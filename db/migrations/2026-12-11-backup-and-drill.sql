-- Backup, restore and restore-drill primitives.
--
-- Applied to the WorkBuddy Cloud Postgres instance on 2026-12-11 and captured by
-- db/schema.sql, which is generated from the live catalog. This file exists so
-- the change is reviewable in git; the live definition is what runs.
--
-- Access model: every function that can read or rewrite the whole database is
-- SECURITY DEFINER and starts with rsi_assert_secret(), the same gate the RSI
-- loop and the error log use. The helpers below it are explicitly revoked from
-- PUBLIC, because PostgreSQL grants EXECUTE to PUBLIC by default and an
-- un-revoked helper would be a database wipe reachable with the publishable key.

create table if not exists public.backup_runs (
  id bigint generated always as identity primary key,
  kind text not null,
  release text,
  tables jsonb not null default '{}'::jsonb,
  total_rows integer not null default 0,
  payload_bytes integer,
  checksum text,
  ok boolean not null default true,
  detail jsonb,
  created_at timestamptz not null default now()
);

alter table public.backup_runs enable row level security;

comment on table public.backup_runs is
  'Audit trail for dumps, restores and drills. Deliberately outside the dump itself so a restore cannot erase its own record.';

-- Dependency order: parents first, children after. Restore deletes in reverse.
create or replace function public._backup_tables()
returns text[]
language sql
immutable
set search_path to 'public', 'pg_temp'
as $fn$
  select array[
    'profiles', 'articles', 'article_editors', 'saved_wines', 'tasting_notes',
    'subscribers', 'billing_events', 'rsi_cases', 'rsi_runs', 'rsi_trials',
    'rsi_memory', 'rsi_feedback', 'agent_versions', 'error_groups', 'app_secrets'
  ]::text[]
$fn$;

-- One md5 per table over the canonical jsonb text of every row. Independent of
-- physical row order, so "same checksum" means "same data", column by column.
create or replace function public._backup_checksums(p_tables text[])
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $fn$
declare
  v_one text;
  v_hash text;
  v_out jsonb := '{}'::jsonb;
begin
  foreach v_one in array p_tables loop
    execute format(
      'select coalesce(md5(string_agg(to_jsonb(x)::text, ''|'' order by to_jsonb(x)::text)), ''empty'') from public.%I x',
      v_one
    ) into v_hash;
    v_out := v_out || jsonb_build_object(v_one, v_hash);
  end loop;
  return v_out;
end
$fn$;

create or replace function public._backup_payload(p_tables text[], p_release text)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $fn$
declare
  v_one text;
  v_rows jsonb;
  v_all jsonb := '{}'::jsonb;
  v_counts jsonb := '{}'::jsonb;
  v_total integer := 0;
begin
  foreach v_one in array p_tables loop
    execute format(
      'select coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)::text), ''[]''::jsonb) from public.%I x',
      v_one
    ) into v_rows;
    v_all := v_all || jsonb_build_object(v_one, v_rows);
    v_counts := v_counts || jsonb_build_object(v_one, jsonb_array_length(v_rows));
    v_total := v_total + jsonb_array_length(v_rows);
  end loop;

  return jsonb_build_object(
    'kind', 'vintage-searcher.backup',
    'schema_version', 1,
    'created_at', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
    'release', p_release,
    'tables', v_all,
    'counts', v_counts,
    'checksums', public._backup_checksums(p_tables),
    'row_total', v_total
  );
end
$fn$;

-- Replace every row of the tables present in the payload. Caller is responsible
-- for the secret check and for running this inside an exception block, which is
-- what makes a half-finished restore roll back instead of leaving a hole.
create or replace function public._backup_restore(p_payload jsonb, p_dry_run boolean)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $fn$
declare
  v_known text[] := public._backup_tables();
  v_in text[];
  v_rev text[];
  v_unknown text[];
  v_one text;
  v_cols text;
  v_ident boolean;
  v_rows jsonb;
  v_n integer;
  v_report jsonb := '{}'::jsonb;
  v_total integer := 0;
  v_seq text;
  v_col text;
  v_max bigint;
  v_after jsonb;
  v_expected jsonb;
  v_verified boolean;
begin
  if p_payload is null or jsonb_typeof(p_payload -> 'tables') <> 'object' then
    raise exception 'backup payload has no tables object' using errcode = '22023';
  end if;

  select coalesce(array_agg(k), '{}'::text[]) into v_in
    from jsonb_object_keys(p_payload -> 'tables') k;
  select coalesce(array_agg(k), '{}'::text[]) into v_unknown
    from jsonb_object_keys(p_payload -> 'tables') k
   where not (k = any(v_known));
  if coalesce(array_length(v_unknown, 1), 0) > 0 then
    raise exception 'payload contains tables that do not exist: %', array_to_string(v_unknown, ', ')
      using errcode = '22023';
  end if;
  if coalesce(array_length(v_in, 1), 0) = 0 then
    raise exception 'payload contains no tables' using errcode = '22023';
  end if;

  -- Keep dependency order, whatever order the JSON object happened to use.
  v_in := array(select t from unnest(v_known) t where t = any(v_in));
  v_rev := array(select t from unnest(v_in) with ordinality as u(t, ord) order by ord desc);

  foreach v_one in array v_in loop
    execute format('select count(*) from public.%I', v_one) into v_n;
    v_report := v_report || jsonb_build_object(v_one, jsonb_build_object(
      'rows_before', v_n,
      'rows_in_payload', coalesce(jsonb_array_length(p_payload -> 'tables' -> v_one), 0)
    ));
    v_total := v_total + coalesce(jsonb_array_length(p_payload -> 'tables' -> v_one), 0);
  end loop;

  if coalesce(p_dry_run, true) then
    return jsonb_build_object(
      'mode', 'dry-run',
      'tables', v_report,
      'row_total', v_total,
      'tables_untouched', array(select t from unnest(v_known) t where not (t = any(v_in)))
    );
  end if;

  -- Children first, so no foreign key is ever pointing at a row being deleted.
  foreach v_one in array v_rev loop
    execute format('delete from public.%I', v_one);
  end loop;

  foreach v_one in array v_in loop
    select string_agg(quote_ident(attname), ',' order by attnum),
           coalesce(bool_or(attidentity <> ''), false)
      into v_cols, v_ident
      from pg_attribute
     where attrelid = format('public.%I', v_one)::regclass
       and attnum > 0
       and not attisdropped
       and attgenerated = '';

    v_rows := p_payload -> 'tables' -> v_one;
    -- Identity columns are GENERATED ALWAYS, so the stored ids can only be
    -- replayed with OVERRIDING SYSTEM VALUE; otherwise the dump loses its keys.
    execute format(
      'insert into public.%I (%s)%s select %s from jsonb_populate_recordset(null::public.%I, $1)',
      v_one,
      v_cols,
      case when v_ident then ' overriding system value' else '' end,
      v_cols,
      v_one
    ) using v_rows;

    -- Put every identity sequence back above the restored maximum, or the next
    -- organic insert collides with a replayed id. Driven from the catalog
    -- because most tables use `id` but article_editors and app_secrets do not
    -- have one at all.
    for v_seq, v_col in
      select pg_get_serial_sequence(format('public.%I', v_one), attname), attname::text
        from pg_attribute
       where attrelid = format('public.%I', v_one)::regclass
         and attnum > 0
         and attidentity <> ''
    loop
      if v_seq is not null then
        execute format('select coalesce(max(%I), 0) from public.%I', v_col, v_one) into v_max;
        perform setval(v_seq, greatest(v_max, 1), v_max > 0);
      end if;
    end loop;
  end loop;

  v_after := public._backup_checksums(v_in);
  v_expected := p_payload -> 'checksums';

  if jsonb_typeof(v_expected) = 'object' then
    select bool_and(v_after ->> k = v_expected ->> k) into v_verified
      from jsonb_object_keys(v_after) k
     where v_expected ? k;
    if v_verified is null then
      v_verified := false;
    end if;
    if not v_verified then
      raise exception 'restored data does not match the payload checksums'
        using errcode = 'DR002';
    end if;
  end if;

  return jsonb_build_object(
    'mode', 'applied',
    'tables', v_report,
    'row_total', v_total,
    'checksums', v_after,
    'verified', v_verified,
    'tables_untouched', array(select t from unnest(v_known) t where not (t = any(v_in)))
  );
end
$fn$;

create or replace function public.backup_dump(
  p_secret text,
  p_release text default null,
  p_include_secrets boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $fn$
declare
  v_tables text[] := public._backup_tables();
  v_payload jsonb;
begin
  perform public.rsi_assert_secret(p_secret);

  -- app_secrets holds the shared secrets that also live in the deployment
  -- environment. Leaving them out keeps a dump that gets copied into a ticket
  -- from leaking the webhook and RSI keys; nothing is lost, because a rebuild
  -- re-seeds them from env.
  if not coalesce(p_include_secrets, false) then
    v_tables := array(select t from unnest(v_tables) t where t <> 'app_secrets');
  end if;

  v_payload := public._backup_payload(v_tables, p_release);

  insert into public.backup_runs (kind, release, tables, total_rows, payload_bytes, checksum, ok, detail)
  values (
    'dump',
    p_release,
    v_payload -> 'counts',
    coalesce((v_payload ->> 'row_total')::int, 0),
    length(v_payload::text),
    md5(v_payload::text),
    true,
    jsonb_build_object('include_secrets', coalesce(p_include_secrets, false))
  );

  return v_payload;
end
$fn$;

create or replace function public.backup_restore(
  p_secret text,
  p_payload jsonb,
  p_dry_run boolean default true
)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $fn$
declare
  v_report jsonb;
begin
  perform public.rsi_assert_secret(p_secret);

  -- The exception block is the safety net: any failure inside unwinds the
  -- deletes and inserts of this whole block, so a restore is all or nothing.
  begin
    v_report := public._backup_restore(p_payload, coalesce(p_dry_run, true));
  exception
    when others then
      insert into public.backup_runs (kind, ok, detail)
      values ('restore', false, jsonb_build_object(
        'error', sqlerrm,
        'state', sqlstate,
        'dry_run', coalesce(p_dry_run, true)
      ));
      raise;
  end;

  if not coalesce(p_dry_run, true) then
    insert into public.backup_runs (kind, tables, total_rows, ok, detail)
    values (
      'restore',
      v_report -> 'tables',
      coalesce((v_report ->> 'row_total')::int, 0),
      coalesce((v_report ->> 'verified')::boolean, false),
      v_report
    );
  end if;

  return v_report;
end
$fn$;

-- Restore the database from a dump taken a moment ago, checksum every table,
-- then throw the work away. Proves the restore path on live data without
-- risking it: the subtransaction below is rolled back by design.
create or replace function public.backup_drill(p_secret text)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $fn$
declare
  v_tables text[] := public._backup_tables();
  v_payload jsonb;
  v_before jsonb;
  v_report jsonb;
  v_ok boolean := false;
  v_error text;
  v_started timestamptz := clock_timestamp();
begin
  perform public.rsi_assert_secret(p_secret);

  v_payload := public._backup_payload(v_tables, 'drill');
  v_before := public._backup_checksums(v_tables);

  begin
    v_report := public._backup_restore(v_payload, false);
    v_ok := coalesce((v_report ->> 'verified')::boolean, false);
    if not v_ok then
      raise exception 'drill: restored rows do not match the dump checksums'
        using errcode = 'DR002';
    end if;
    raise exception 'drill complete, rolling back' using errcode = 'DR001';
  exception
    when sqlstate 'DR001' then
      null;
    when others then
      v_error := sqlstate || ': ' || sqlerrm;
  end;

  v_report := coalesce(v_report, '{}'::jsonb) || jsonb_build_object(
    'mode', 'drill',
    'ok', v_ok,
    'error', v_error,
    'rolled_back', true,
    'duration_ms', (extract(epoch from clock_timestamp() - v_started) * 1000)::int,
    'checksums_match', v_before
  );

  insert into public.backup_runs (kind, tables, total_rows, ok, detail)
  values (
    'drill',
    coalesce(v_report -> 'tables', v_payload -> 'counts'),
    coalesce((v_payload ->> 'row_total')::int, 0),
    v_ok,
    v_report
  );

  return v_report;
end
$fn$;

create or replace function public.backup_runs_recent(p_secret text, p_limit integer default 20)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $fn$
declare
  v_out jsonb;
begin
  perform public.rsi_assert_secret(p_secret);
  select coalesce(jsonb_agg(to_jsonb(r) order by r.created_at desc), '[]'::jsonb) into v_out
    from (
      select id, kind, release, tables, total_rows, payload_bytes, checksum, ok, detail, created_at
        from public.backup_runs
       order by created_at desc
       limit least(greatest(coalesce(p_limit, 20), 1), 200)
    ) r;
  return v_out;
end
$fn$;

-- Regenerate the whole schema from the live catalog, so `db/schema.sql` in git
-- is never older than the database it documents. Only the shape is exported:
-- rows are the dump's job. Written as a function rather than a checked-in
-- hand-made file because a hand-made file is exactly what drifts.
create or replace function public.backup_schema(p_secret text)
returns text
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $fn$
declare
  v_out text;
  v_block text;
begin
  perform public.rsi_assert_secret(p_secret);

  v_out := '-- Vintage Searcher database schema.' || chr(10)
        || '-- Generated from the live catalog on '
        || to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') || '.' || chr(10)
        || '-- Do not edit by hand: `npm run db:schema` rewrites this file, and CI fails' || chr(10)
        || '-- when the committed copy stops matching the database.' || chr(10) || chr(10);

  -- Tables, in name order. Foreign keys are added afterwards so order does not
  -- matter and a rebuild never has to guess.
  select string_agg(
           format('create table public.%I (', c.relname) || chr(10)
           || (
                select string_agg(
                         '  ' || format(
                           '%I %s%s%s',
                           a.attname,
                           format_type(a.atttypid, a.atttypmod),
                           case when a.attidentity <> '' then ' generated always as identity' else '' end,
                           (case when a.attnotnull then ' not null' else '' end)
                           || (case when d.adbin is not null and a.attidentity = ''
                                    then ' default ' || pg_get_expr(d.adbin, d.adrelid) else '' end)
                         ),
                         ',' || chr(10) order by a.attnum
                       )
                  from pg_attribute a
                  left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
                 where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
               )
           || chr(10) || ');'
           , chr(10) order by c.relname
         )
    into v_block
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r';

  v_out := v_out || v_block || chr(10) || chr(10)
        || '-- Row level security is on for every table; the policies below are the only way in.'
        || chr(10);

  select string_agg(format('alter table public.%I enable row level security;', c.relname), chr(10))
    into v_block
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity;
  v_out := v_out || coalesce(v_block, '') || chr(10) || chr(10);

  select string_agg(
           format('alter table public.%I add constraint %I %s;',
                  c.relname, con.conname, pg_get_constraintdef(con.oid)),
           chr(10)
           order by case con.contype when 'p' then 1 when 'u' then 2 when 'c' then 3 else 4 end, con.conname
         )
    into v_block
    from pg_constraint con
    join pg_class c on c.oid = con.conrelid
    join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and con.contype in ('p', 'u', 'f', 'c');
  v_out := v_out || coalesce(v_block, '') || chr(10) || chr(10);

  select string_agg(pg_get_indexdef(i.indexrelid) || ';', chr(10))
    into v_block
    from pg_index i
    join pg_class c on c.oid = i.indrelid
    join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public'
     and not i.indisprimary
     and not exists (
       select 1 from pg_constraint con where con.conindid = i.indexrelid and con.conrelid = i.indrelid
     );
  if v_block is not null then
    v_out := v_out || v_block || chr(10) || chr(10);
  end if;

  select string_agg(
           format('create policy %I on public.%I as %s for %s to %s%s%s;',
                  pol.polname,
                  c.relname,
                  case when pol.polpermissive then 'permissive' else 'restrictive' end,
                  case pol.polcmd when 'r' then 'select' when 'a' then 'insert'
                                  when 'w' then 'update' when 'd' then 'delete' else 'all' end,
                  case when 0 = any(pol.polroles) then 'public'
                       else (select string_agg(quote_ident(r.rolname), ', ')
                               from pg_roles r where r.oid = any(pol.polroles)) end,
                  case when pol.polqual is not null
                       then ' using (' || pg_get_expr(pol.polqual, pol.polrelid) || ')' else '' end,
                  case when pol.polwithcheck is not null
                       then ' with check (' || pg_get_expr(pol.polwithcheck, pol.polrelid) || ')' else '' end),
           chr(10) order by c.relname, pol.polname
         )
    into v_block
    from pg_policy pol
    join pg_class c on c.oid = pol.polrelid
    join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public';
  if v_block is not null then
    v_out := v_out || v_block || chr(10) || chr(10);
  end if;

  select string_agg(
           format('grant %s on public.%I to %I;', g.privs, g.table_name, g.grantee),
           chr(10) order by g.grantee, g.table_name
         )
    into v_block
    from (
      select g.table_name, g.grantee,
             string_agg(g.privilege_type, ', ' order by g.privilege_type) as privs
        from information_schema.role_table_grants g
       where g.table_schema = 'public'
         and g.grantee in ('anon', 'authenticated', 'service_role')
       group by g.table_name, g.grantee
    ) g;
  if v_block is not null then
    v_out := v_out || v_block || chr(10) || chr(10);
  end if;

  -- pg_get_functiondef returns the statement without its trailing semicolon, so
  -- one has to be appended; otherwise two definitions glue together into
  -- "CREATE ... CREATE ..." and the replay fails on the second one.
  select string_agg(rtrim(pg_get_functiondef(p.oid), chr(10) || ';') || ';', chr(10) order by p.proname)
    into v_block
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prokind = 'f'
     and p.proname not like 'plpgsql%';
  v_out := v_out || coalesce(v_block, '') || chr(10) || chr(10);

  -- Functions are EXECUTE-to-PUBLIC by default in PostgreSQL, so the rebuild has
  -- to reproduce the revokes as well as the grants. Missing this step would
  -- re-create the internal helpers with an open door.
  select string_agg(x.line, chr(10) order by x.ord, x.srt, x.line)
    into v_block
    from (
      select format('revoke all on function public.%I(%s) from public, anon, authenticated;',
                    p.proname, pg_get_function_identity_arguments(p.oid)) as line,
             1 as ord, p.proname as srt
        from pg_proc p
        join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and p.prokind = 'f'
      union all
      select format('grant execute on function public.%I(%s) to %I;',
                    p.proname, pg_get_function_identity_arguments(p.oid), rp.grantee),
             2, p.proname
        from information_schema.routine_privileges rp
        join pg_proc p on rp.specific_name = p.proname || '_' || p.oid
        join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public'
         and rp.grantee in ('anon', 'authenticated', 'service_role')
    ) x;
  v_out := v_out || coalesce(v_block, '') || chr(10);

  return v_out;
end
$fn$;

revoke all on function public._backup_tables() from public;
revoke all on function public._backup_checksums(text[]) from public;
revoke all on function public._backup_payload(text[], text) from public;
revoke all on function public._backup_restore(jsonb, boolean) from public;

grant execute on function public.backup_dump(text, text, boolean) to anon, authenticated;
grant execute on function public.backup_restore(text, jsonb, boolean) to anon, authenticated;
grant execute on function public.backup_drill(text) to anon, authenticated;
grant execute on function public.backup_runs_recent(text, integer) to anon, authenticated;
grant execute on function public.backup_schema(text) to anon, authenticated;
