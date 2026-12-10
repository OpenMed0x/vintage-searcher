-- Vintage Searcher database schema.
-- Generated from the live catalog by `npm run db:schema`. Do not edit by hand.
-- `npm run db:schema --check` compares this file with the database.
-- `npm run db:schema --verify` replays it into a throwaway schema.

create table public.agent_versions (
  version integer not null,
  parent_version integer,
  safety_core text not null,
  safety_hash text not null,
  policy text not null,
  origin text not null default 'human'::text,
  note text,
  status text not null default 'candidate'::text,
  train_score numeric,
  heldout_score numeric,
  evaluated_at timestamp with time zone,
  created_at timestamp with time zone not null default now()
);
create table public.app_secrets (
  name text not null,
  value text not null,
  created_at timestamp with time zone not null default now()
);
create table public.article_editors (
  owner_id text not null,
  note text,
  created_at timestamp with time zone not null default now()
);
create table public.articles (
  id bigint generated always as identity not null,
  owner_id text not null default auth.uid(),
  owner_name text,
  slug text not null,
  title text not null,
  category text not null default 'FEATURE'::text,
  excerpt text,
  body text,
  image text,
  author text,
  status text not null default 'draft'::text,
  published_at timestamp with time zone,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now()
);
create table public.backup_runs (
  id bigint generated always as identity not null,
  kind text not null,
  release text,
  tables jsonb not null default '{}'::jsonb,
  total_rows integer not null default 0,
  payload_bytes integer,
  checksum text,
  ok boolean not null default true,
  detail jsonb,
  created_at timestamp with time zone not null default now()
);
create table public.billing_events (
  event_id text not null,
  event_type text not null,
  owner_id text,
  payload jsonb,
  created_at timestamp with time zone not null default now()
);
create table public.error_groups (
  fingerprint text not null,
  name text,
  message text,
  path text,
  release text,
  scope text,
  stack_head text,
  hits integer not null default 1,
  first_seen timestamp with time zone not null default now(),
  last_seen timestamp with time zone not null default now()
);
create table public.profiles (
  id bigint generated always as identity not null,
  owner_id text not null default auth.uid(),
  display_name text,
  tier text not null default 'free'::text,
  tier_expires_at timestamp with time zone,
  created_at timestamp with time zone not null default now(),
  trial_used_at timestamp with time zone
);
create table public.rsi_cases (
  id bigint not null default nextval('rsi_cases_id_seq'::regclass),
  question text not null,
  wine_id text,
  split text not null default 'train'::text,
  weight numeric not null default 1,
  tags text[] not null default '{}'::text[],
  notes text,
  active boolean not null default true,
  created_at timestamp with time zone not null default now()
);
create table public.rsi_feedback (
  id bigint not null default nextval('rsi_feedback_id_seq'::regclass),
  question text not null,
  answer text,
  rating smallint not null,
  locale text,
  note text,
  created_at timestamp with time zone not null default now()
);
create table public.rsi_memory (
  id bigint not null default nextval('rsi_memory_id_seq'::regclass),
  kind text not null,
  body text not null,
  tags text[] not null default '{}'::text[],
  score_delta numeric,
  version integer,
  run_id bigint,
  uses integer not null default 0,
  last_used_at timestamp with time zone,
  retired boolean not null default false,
  created_at timestamp with time zone not null default now()
);
create table public.rsi_runs (
  id bigint not null default nextval('rsi_runs_id_seq'::regclass),
  baseline_version integer not null,
  candidate_version integer,
  train_score numeric,
  baseline_train_score numeric,
  heldout_score numeric,
  baseline_heldout_score numeric,
  decision text not null,
  reason text,
  calls integer not null default 0,
  duration_ms integer,
  sandbox_id text,
  detail jsonb,
  created_at timestamp with time zone not null default now()
);
create table public.rsi_trials (
  id bigint not null default nextval('rsi_trials_id_seq'::regclass),
  run_id bigint not null,
  case_id bigint,
  version integer not null,
  split text,
  answer text,
  rules_score numeric,
  judge_score numeric,
  total_score numeric,
  reasons jsonb,
  created_at timestamp with time zone not null default now()
);
create table public.saved_wines (
  id bigint generated always as identity not null,
  owner_id text not null default auth.uid(),
  owner_name text,
  wine_id text not null,
  wine_name text not null,
  winery text,
  wine_vintage text,
  region text,
  country text,
  score numeric(4,1),
  price text,
  image text,
  created_at timestamp with time zone not null default now()
);
create table public.subscribers (
  id bigint generated always as identity not null,
  email text not null,
  locale text,
  source text,
  created_at timestamp with time zone not null default now(),
  status text not null default 'pending'::text,
  confirm_token text,
  confirmed_at timestamp with time zone,
  unsubscribed_at timestamp with time zone
);
create table public.tasting_notes (
  id bigint generated always as identity not null,
  owner_id text not null default auth.uid(),
  owner_name text,
  wine_id text not null,
  wine_name text not null,
  winery text,
  score numeric(4,1),
  note text not null,
  drink_from integer,
  drink_to integer,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now()
);

-- Row level security is on for every table; the policies below are the only way in.
alter table public.agent_versions enable row level security;
alter table public.saved_wines enable row level security;
alter table public.tasting_notes enable row level security;
alter table public.app_secrets enable row level security;
alter table public.subscribers enable row level security;
alter table public.articles enable row level security;
alter table public.profiles enable row level security;
alter table public.billing_events enable row level security;
alter table public.rsi_runs enable row level security;
alter table public.error_groups enable row level security;
alter table public.article_editors enable row level security;
alter table public.rsi_cases enable row level security;
alter table public.rsi_trials enable row level security;
alter table public.rsi_memory enable row level security;
alter table public.rsi_feedback enable row level security;
alter table public.backup_runs enable row level security;

alter table public.agent_versions add constraint agent_versions_pkey PRIMARY KEY (version);
alter table public.app_secrets add constraint app_secrets_pkey PRIMARY KEY (name);
alter table public.article_editors add constraint article_editors_pkey PRIMARY KEY (owner_id);
alter table public.articles add constraint articles_pkey PRIMARY KEY (id);
alter table public.backup_runs add constraint backup_runs_pkey PRIMARY KEY (id);
alter table public.billing_events add constraint billing_events_pkey PRIMARY KEY (event_id);
alter table public.error_groups add constraint error_groups_pkey PRIMARY KEY (fingerprint);
alter table public.profiles add constraint profiles_pkey PRIMARY KEY (id);
alter table public.rsi_cases add constraint rsi_cases_pkey PRIMARY KEY (id);
alter table public.rsi_feedback add constraint rsi_feedback_pkey PRIMARY KEY (id);
alter table public.rsi_memory add constraint rsi_memory_pkey PRIMARY KEY (id);
alter table public.rsi_runs add constraint rsi_runs_pkey PRIMARY KEY (id);
alter table public.rsi_trials add constraint rsi_trials_pkey PRIMARY KEY (id);
alter table public.saved_wines add constraint saved_wines_pkey PRIMARY KEY (id);
alter table public.subscribers add constraint subscribers_pkey PRIMARY KEY (id);
alter table public.tasting_notes add constraint tasting_notes_pkey PRIMARY KEY (id);
alter table public.articles add constraint articles_slug_key UNIQUE (slug);
alter table public.profiles add constraint profiles_owner_id_key UNIQUE (owner_id);
alter table public.saved_wines add constraint saved_wines_owner_id_wine_id_key UNIQUE (owner_id, wine_id);
alter table public.subscribers add constraint subscribers_email_key UNIQUE (email);
alter table public.rsi_trials add constraint rsi_trials_run_id_fkey FOREIGN KEY (run_id) REFERENCES rsi_runs(id) ON DELETE CASCADE;

CREATE INDEX error_groups_last_seen_idx ON public.error_groups USING btree (last_seen DESC);

create policy article_editors_read_own on public.article_editors as permissive for select to authenticated using ((owner_id = auth.uid()));
create policy articles_delete_own on public.articles as permissive for delete to anon, authenticated using (((auth.uid() IS NOT NULL) AND (auth.uid() <> 'anon'::text) AND (owner_id = auth.uid())));
create policy articles_editor_delete on public.articles as permissive for delete to authenticated using ((EXISTS ( SELECT 1
   FROM article_editors e
  WHERE (e.owner_id = auth.uid()))));
create policy articles_editor_insert on public.articles as permissive for insert to authenticated with check (((owner_id = auth.uid()) AND (EXISTS ( SELECT 1
   FROM article_editors e
  WHERE (e.owner_id = auth.uid())))));
create policy articles_editor_read on public.articles as permissive for select to authenticated using ((EXISTS ( SELECT 1
   FROM article_editors e
  WHERE (e.owner_id = auth.uid()))));
create policy articles_editor_update on public.articles as permissive for update to authenticated using ((EXISTS ( SELECT 1
   FROM article_editors e
  WHERE (e.owner_id = auth.uid())))) with check ((EXISTS ( SELECT 1
   FROM article_editors e
  WHERE (e.owner_id = auth.uid()))));
create policy articles_insert_own on public.articles as permissive for insert to authenticated with check (((auth.uid() IS NOT NULL) AND (auth.uid() <> 'anon'::text) AND (owner_id = auth.uid()) AND (COALESCE(status, 'draft'::text) = ANY (ARRAY['draft'::text, 'submitted'::text]))));
create policy articles_read_published on public.articles as permissive for select to anon, authenticated using (((status = 'published'::text) OR (owner_id = auth.uid())));
create policy articles_update_own on public.articles as permissive for update to authenticated using (((auth.uid() IS NOT NULL) AND (auth.uid() <> 'anon'::text) AND (owner_id = auth.uid()))) with check (((auth.uid() IS NOT NULL) AND (auth.uid() <> 'anon'::text) AND (owner_id = auth.uid()) AND (COALESCE(status, 'draft'::text) = ANY (ARRAY['draft'::text, 'submitted'::text]))));
create policy profiles_insert_own on public.profiles as permissive for insert to anon, authenticated with check (((auth.uid() IS NOT NULL) AND (auth.uid() <> 'anon'::text) AND (owner_id = auth.uid())));
create policy profiles_read_all on public.profiles as permissive for select to anon, authenticated using (true);
create policy profiles_update_own on public.profiles as permissive for update to anon, authenticated using (((auth.uid() IS NOT NULL) AND (auth.uid() <> 'anon'::text) AND (owner_id = auth.uid()))) with check (((auth.uid() IS NOT NULL) AND (auth.uid() <> 'anon'::text) AND (owner_id = auth.uid()) AND (tier = ANY (ARRAY['free'::text, 'member'::text]))));
create policy saved_wines_delete_own on public.saved_wines as permissive for delete to anon, authenticated using (((auth.uid() IS NOT NULL) AND (auth.uid() <> 'anon'::text) AND (owner_id = auth.uid())));
create policy saved_wines_insert_own on public.saved_wines as permissive for insert to anon, authenticated with check (((auth.uid() IS NOT NULL) AND (auth.uid() <> 'anon'::text) AND (owner_id = auth.uid())));
create policy saved_wines_read_own on public.saved_wines as permissive for select to anon, authenticated using (((auth.uid() IS NOT NULL) AND (auth.uid() <> 'anon'::text) AND (owner_id = auth.uid())));
create policy subscribers_insert_any on public.subscribers as permissive for insert to anon, authenticated with check (true);
create policy tasting_notes_delete_own on public.tasting_notes as permissive for delete to anon, authenticated using (((auth.uid() IS NOT NULL) AND (auth.uid() <> 'anon'::text) AND (owner_id = auth.uid())));
create policy tasting_notes_insert_own on public.tasting_notes as permissive for insert to anon, authenticated with check (((auth.uid() IS NOT NULL) AND (auth.uid() <> 'anon'::text) AND (owner_id = auth.uid())));
create policy tasting_notes_read_all on public.tasting_notes as permissive for select to anon, authenticated using (true);
create policy tasting_notes_update_own on public.tasting_notes as permissive for update to anon, authenticated using (((auth.uid() IS NOT NULL) AND (auth.uid() <> 'anon'::text) AND (owner_id = auth.uid()))) with check (((auth.uid() IS NOT NULL) AND (auth.uid() <> 'anon'::text) AND (owner_id = auth.uid())));

grant SELECT on public.article_editors to anon;
grant DELETE, INSERT, SELECT, UPDATE on public.articles to anon;
grant SELECT on public.backup_runs to anon;
grant SELECT on public.error_groups to anon;
grant INSERT, SELECT, UPDATE on public.profiles to anon;
grant DELETE, INSERT, SELECT, UPDATE on public.saved_wines to anon;
grant INSERT, SELECT on public.subscribers to anon;
grant DELETE, INSERT, SELECT, UPDATE on public.tasting_notes to anon;
grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.article_editors to authenticated;
grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.articles to authenticated;
grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.backup_runs to authenticated;
grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.error_groups to authenticated;
grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.profiles to authenticated;
grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.saved_wines to authenticated;
grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.subscribers to authenticated;
grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.tasting_notes to authenticated;
grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.agent_versions to service_role;
grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.app_secrets to service_role;
grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.article_editors to service_role;
grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.articles to service_role;
grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.backup_runs to service_role;
grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.billing_events to service_role;
grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.error_groups to service_role;
grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.profiles to service_role;
grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rsi_cases to service_role;
grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rsi_feedback to service_role;
grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rsi_memory to service_role;
grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rsi_runs to service_role;
grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.rsi_trials to service_role;
grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.saved_wines to service_role;
grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.subscribers to service_role;
grant DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE on public.tasting_notes to service_role;

CREATE OR REPLACE FUNCTION public._backup_checksums(p_tables text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
$function$;
CREATE OR REPLACE FUNCTION public._backup_payload(p_tables text[], p_release text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
$function$;
CREATE OR REPLACE FUNCTION public._backup_restore(p_payload jsonb, p_dry_run boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
    execute format(
      'insert into public.%I (%s)%s select %s from jsonb_populate_recordset(null::public.%I, $1)',
      v_one,
      v_cols,
      case when v_ident then ' overriding system value' else '' end,
      v_cols,
      v_one
    ) using v_rows;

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
$function$;
CREATE OR REPLACE FUNCTION public._backup_tables()
 RETURNS text[]
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select array[
    'profiles', 'articles', 'article_editors', 'saved_wines', 'tasting_notes',
    'subscribers', 'billing_events', 'rsi_cases', 'rsi_runs', 'rsi_trials',
    'rsi_memory', 'rsi_feedback', 'agent_versions', 'error_groups', 'app_secrets'
  ]::text[]
$function$;
CREATE OR REPLACE FUNCTION public.apply_billing_event(p_event_id text, p_event_type text, p_owner_id text, p_days integer, p_secret text, p_payload jsonb DEFAULT NULL::jsonb)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_secret text;
  v_seen boolean;
  v_days integer := least(greatest(coalesce(p_days, 0), 0), 3660);
begin
  select value into v_secret from public.app_secrets where name = 'billing_webhook_secret';
  if v_secret is null or p_secret is distinct from v_secret then
    raise exception 'invalid billing secret' using errcode = '42501';
  end if;

  select exists(select 1 from public.billing_events where event_id = p_event_id) into v_seen;
  if v_seen then
    return 'duplicate';
  end if;

  insert into public.billing_events (event_id, event_type, owner_id, payload)
  values (p_event_id, coalesce(p_event_type, 'unknown'), p_owner_id, p_payload);

  if p_owner_id is not null and v_days > 0 then
    perform set_config('vs.tier_privileged', 'on', true);

    insert into public.profiles (owner_id, tier, tier_expires_at, trial_used_at)
    values (p_owner_id, 'member', now() + make_interval(days => v_days), now())
    on conflict (owner_id) do update
      set tier = 'member',
          tier_expires_at = greatest(now(), coalesce(public.profiles.tier_expires_at, now()))
                            + make_interval(days => v_days);
  end if;

  return 'applied';
end $function$;
CREATE OR REPLACE FUNCTION public.backup_drill(p_secret text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
$function$;
CREATE OR REPLACE FUNCTION public.backup_dump(p_secret text, p_release text DEFAULT NULL::text, p_include_secrets boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_tables text[] := public._backup_tables();
  v_payload jsonb;
begin
  perform public.rsi_assert_secret(p_secret);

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
$function$;
CREATE OR REPLACE FUNCTION public.backup_restore(p_secret text, p_payload jsonb, p_dry_run boolean DEFAULT true)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_report jsonb;
begin
  perform public.rsi_assert_secret(p_secret);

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
$function$;
CREATE OR REPLACE FUNCTION public.backup_runs_recent(p_secret text, p_limit integer DEFAULT 20)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
$function$;
CREATE OR REPLACE FUNCTION public.backup_schema(p_secret text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
      select g1.table_name, g1.grantee,
             string_agg(g1.privilege_type, ', ' order by g1.privilege_type) as privs
        from information_schema.role_table_grants g1
       where g1.table_schema = 'public'
         and g1.grantee in ('anon', 'authenticated', 'service_role')
       group by g1.table_name, g1.grantee
    ) g;
  if v_block is not null then
    v_out := v_out || v_block || chr(10) || chr(10);
  end if;

  select string_agg(rtrim(pg_get_functiondef(p.oid), chr(10) || ';') || ';', chr(10) order by p.proname)
    into v_block
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prokind = 'f'
     and p.proname not like 'plpgsql%';
  v_out := v_out || coalesce(v_block, '') || chr(10) || chr(10);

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
$function$;
CREATE OR REPLACE FUNCTION public.backup_schema_selftest(p_secret text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_ddl text;
  v_sql text;
  v_tables integer := 0;
  v_funcs integer := 0;
  v_ok boolean := false;
  v_err text;
begin
  perform public.rsi_assert_secret(p_secret);

  v_ddl := public.backup_schema(p_secret);
  v_sql := replace(v_ddl, 'public.', 'vs_schema_check.');

  execute 'drop schema if exists vs_schema_check cascade';
  execute 'create schema vs_schema_check';

  begin
    execute v_sql;
    select count(*) into v_tables
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'vs_schema_check' and c.relkind = 'r';
    select count(*) into v_funcs
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'vs_schema_check';
    v_ok := v_tables >= 16 and v_funcs >= 30;
    execute 'drop schema vs_schema_check cascade';
  exception
    when others then
      v_err := sqlstate || ': ' || sqlerrm;
      execute 'drop schema if exists vs_schema_check cascade';
  end;

  return jsonb_build_object('ok', v_ok, 'tables', v_tables, 'functions', v_funcs, 'error', v_err);
end
$function$;
CREATE OR REPLACE FUNCTION public.confirm_subscription(p_token text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_rows int;
begin
  if p_token is null or length(p_token) < 16 then return 'unknown'; end if;
  update public.subscribers
     set status = 'confirmed', confirmed_at = now()
   where confirm_token = p_token and unsubscribed_at is null and status <> 'confirmed';
  get diagnostics v_rows = row_count;
  if v_rows > 0 then return 'confirmed'; end if;
  if exists (select 1 from public.subscribers where confirm_token = p_token) then return 'already'; end if;
  return 'unknown';
end $function$;
CREATE OR REPLACE FUNCTION public.delete_my_account()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  uid text := auth.uid();
  v_notes int; v_saved int; v_drafts int; v_articles int;
begin
  if uid is null or uid = 'anon' then
    raise exception 'authentication required' using errcode = '28000';
  end if;

  delete from public.tasting_notes where owner_id = uid;
  get diagnostics v_notes = row_count;

  delete from public.saved_wines where owner_id = uid;
  get diagnostics v_saved = row_count;

  delete from public.articles where owner_id = uid and status <> 'published';
  get diagnostics v_drafts = row_count;

  -- Published pieces stay online as editorial output, but stripped of any link
  -- back to the person: no uid, no display name, no byline.
  update public.articles
     set owner_id = 'deleted:' || id::text,
         owner_name = null,
         author = 'Vintage Searcher Editorial'
   where owner_id = uid;
  get diagnostics v_articles = row_count;

  delete from public.profiles where owner_id = uid;

  return jsonb_build_object('notes', v_notes, 'saved', v_saved, 'drafts', v_drafts, 'articles', v_articles);
end $function$;
CREATE OR REPLACE FUNCTION public.error_record(p_secret text, p_fingerprint text, p_name text DEFAULT NULL::text, p_message text DEFAULT NULL::text, p_path text DEFAULT NULL::text, p_release text DEFAULT NULL::text, p_scope text DEFAULT NULL::text, p_stack_head text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  perform public.rsi_assert_secret(p_secret);
  insert into public.error_groups as g (fingerprint, name, message, path, release, scope, stack_head)
  values (p_fingerprint, left(p_name, 80), left(p_message, 400), left(p_path, 160), left(p_release, 40), left(p_scope, 24), left(p_stack_head, 1200))
  on conflict (fingerprint) do update
    set hits = g.hits + 1,
        last_seen = now(),
        release = coalesce(excluded.release, g.release),
        path = coalesce(excluded.path, g.path);
  delete from public.error_groups where last_seen < now() - interval '90 days';
end $function$;
CREATE OR REPLACE FUNCTION public.errors_recent(p_secret text, p_days integer DEFAULT 7, p_limit integer DEFAULT 50)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_days integer := greatest(1, least(90, coalesce(p_days, 7)));
  v_limit integer := greatest(1, least(200, coalesce(p_limit, 50)));
begin
  perform public.rsi_assert_secret(p_secret);
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'fingerprint', t.fingerprint, 'name', t.name, 'message', t.message,
      'path', t.path, 'release', t.release, 'scope', t.scope,
      'hits', t.hits, 'firstSeen', t.first_seen, 'lastSeen', t.last_seen,
      'stack', t.stack_head) order by t.last_seen desc), '[]'::jsonb)
    from (
      select * from public.error_groups
      where last_seen > now() - make_interval(days => v_days)
      order by last_seen desc
      limit v_limit
    ) t
  );
end $function$;
CREATE OR REPLACE FUNCTION public.guard_profile_tier()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  privileged boolean := coalesce(current_setting('vs.tier_privileged', true), 'off') = 'on';
begin
  if tg_op = 'INSERT' then
    if not privileged then
      new.tier := 'free';
      new.tier_expires_at := null;
      new.trial_used_at := null;
    end if;
    return new;
  end if;

  if privileged then
    return new;
  end if;

  if new.tier is distinct from old.tier
     or new.tier_expires_at is distinct from old.tier_expires_at
     or new.trial_used_at is distinct from old.trial_used_at then
    raise exception 'membership fields are managed by the server' using errcode = '42501';
  end if;
  return new;
end $function$;
CREATE OR REPLACE FUNCTION public.guard_subscriber_row()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  new.status := 'pending';
  new.confirmed_at := null;
  new.unsubscribed_at := null;
  new.created_at := now();
  if new.confirm_token is null or length(new.confirm_token) < 16 then
    new.confirm_token := replace(gen_random_uuid()::text, '-', '');
  end if;
  return new;
end $function$;
CREATE OR REPLACE FUNCTION public.request_subscription(p_email text, p_locale text DEFAULT 'en'::text, p_source text DEFAULT 'footer'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_email text := lower(trim(coalesce(p_email, '')));
  v_token text;
  v_row public.subscribers%rowtype;
begin
  if v_email = '' or length(v_email) > 254 or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$' then
    raise exception 'invalid email' using errcode = '22023';
  end if;

  select * into v_row from public.subscribers where email = v_email;

  if found and v_row.unsubscribed_at is not null then
    return jsonb_build_object('status', 'unsubscribed');
  end if;
  if found and v_row.status = 'confirmed' then
    return jsonb_build_object('status', 'confirmed');
  end if;

  v_token := replace(gen_random_uuid()::text, '-', '') || substr(md5(random()::text), 1, 8);

  if found then
    update public.subscribers
       set confirm_token = v_token,
           locale = coalesce(nullif(p_locale, ''), locale),
           source = coalesce(nullif(p_source, ''), source)
     where id = v_row.id;
  else
    insert into public.subscribers (email, locale, source, confirm_token)
    values (v_email, nullif(p_locale, ''), nullif(p_source, ''), v_token);
  end if;

  return jsonb_build_object('status', 'pending', 'token', v_token);
end $function$;
CREATE OR REPLACE FUNCTION public.rsi_activate_version(p_secret text, p_version integer, p_reason text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_train numeric; v_held numeric;
begin
  perform public.rsi_assert_secret(p_secret);
  select train_score, heldout_score into v_train, v_held from public.agent_versions where version = p_version;
  if not found then
    raise exception 'unknown version' using errcode = '22023';
  end if;
  if v_train is null or v_held is null then
    raise exception 'version has never been benchmarked' using errcode = 'P0001';
  end if;
  update public.agent_versions set status = 'retired' where status = 'active';
  update public.agent_versions set status = 'active' where version = p_version;
  insert into public.rsi_runs (baseline_version, candidate_version, decision, reason, detail)
  values (p_version, null, 'rollback', left(coalesce(p_reason, 'manual rollback'), 600),
          jsonb_build_object('by', 'human'));
  return jsonb_build_object('activeVersion', p_version);
end $function$;
CREATE OR REPLACE FUNCTION public.rsi_active_genome()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$ select to_jsonb(v) from (select version, safety_core, safety_hash, policy, train_score, heldout_score from public.agent_versions where status = 'active' order by version desc limit 1) v $function$;
CREATE OR REPLACE FUNCTION public.rsi_add_feedback(p_question text, p_answer text DEFAULT NULL::text, p_rating integer DEFAULT 1, p_locale text DEFAULT NULL::text, p_note text DEFAULT NULL::text)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_id bigint;
begin
  if p_rating is null or p_rating not in (-1, 1) then
    raise exception 'rating must be -1 or 1' using errcode = '22023';
  end if;
  if p_question is null or length(trim(p_question)) < 2 then
    raise exception 'question required' using errcode = '22023';
  end if;
  insert into public.rsi_feedback (question, answer, rating, locale, note)
  values (left(trim(p_question), 500), left(coalesce(p_answer, ''), 4000), p_rating, left(coalesce(p_locale, ''), 8), left(coalesce(p_note, ''), 500))
  returning id into v_id;
  return v_id;
end $function$;
CREATE OR REPLACE FUNCTION public.rsi_assert_secret(p_secret text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$ declare v text; begin select value into v from public.app_secrets where name = 'rsi_admin_secret'; if v is null or p_secret is null or p_secret is distinct from v then raise exception 'invalid rsi admin secret' using errcode = '42501'; end if; end $function$;
CREATE OR REPLACE FUNCTION public.rsi_cases(p_split text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$ select coalesce(jsonb_agg(jsonb_build_object('id', id, 'question', question, 'wineId', wine_id, 'split', split, 'tags', tags, 'weight', weight) order by id), '[]'::jsonb) from public.rsi_cases where active and (p_split is null or split = p_split) $function$;
CREATE OR REPLACE FUNCTION public.rsi_recall(p_tags text[] DEFAULT '{}'::text[], p_limit integer DEFAULT 6)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_out jsonb;
begin
  with scored as (
    select m.id, m.kind, m.body, m.tags, m.score_delta,
           (select count(*) from unnest(coalesce(p_tags, '{}'::text[])) t where t = any(m.tags)) as overlap
      from public.rsi_memory m
     where not m.retired
  ), picked as (
    select * from scored
     order by overlap desc, abs(coalesce(score_delta, 0)) desc, id desc
     limit greatest(1, least(coalesce(p_limit, 6), 20))
  ), touched as (
    update public.rsi_memory m
       set uses = m.uses + 1, last_used_at = now()
      from picked p where m.id = p.id
    returning m.id
  )
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'body', body, 'tags', tags, 'scoreDelta', score_delta) order by id desc), '[]'::jsonb)
    into v_out
    from picked;
  return v_out;
end $function$;
CREATE OR REPLACE FUNCTION public.rsi_remember(p_secret text, p_kind text, p_body text, p_tags text[] DEFAULT '{}'::text[], p_score_delta numeric DEFAULT NULL::numeric, p_version integer DEFAULT NULL::integer, p_run_id bigint DEFAULT NULL::bigint)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_id bigint; v_kind text := coalesce(nullif(p_kind, ''), 'lesson');
begin
  perform public.rsi_assert_secret(p_secret);
  if p_body is null or length(trim(p_body)) < 8 then
    raise exception 'memory body too short' using errcode = '22023';
  end if;
  insert into public.rsi_memory (kind, body, tags, score_delta, version, run_id)
  values (left(v_kind, 24), left(trim(p_body), 1200), coalesce(p_tags, '{}'::text[]), p_score_delta, p_version, p_run_id)
  returning id into v_id;
  return v_id;
end $function$;
CREATE OR REPLACE FUNCTION public.rsi_save_generation(p_secret text, p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_cand jsonb := coalesce(p_payload->'candidate', '{}'::jsonb);
  v_run jsonb := coalesce(p_payload->'run', '{}'::jsonb);
  v_trials jsonb := coalesce(p_payload->'trials', '[]'::jsonb);
  v_version integer := nullif(v_cand->>'version', '')::integer;
  v_parent integer := nullif(v_cand->>'parent_version', '')::integer;
  v_policy text := v_cand->>'policy';
  v_safety text := v_cand->>'safety_core';
  v_hash text := v_cand->>'safety_hash';
  v_canon_safety text;
  v_canon_hash text;
  v_decision text := coalesce(nullif(v_run->>'decision', ''), 'rejected');
  v_train numeric := nullif(v_run->>'train_score', '')::numeric;
  v_base_train numeric := nullif(v_run->>'baseline_train_score', '')::numeric;
  v_held numeric := nullif(v_run->>'heldout_score', '')::numeric;
  v_base_held numeric := nullif(v_run->>'baseline_heldout_score', '')::numeric;
  v_run_id bigint;
  v_train_n integer := 0;
  v_held_n integer := 0;
begin
  perform public.rsi_assert_secret(p_secret);

  -- A generation that never produced a candidate (mutation rejected, budget
  -- exhausted) still belongs in the audit trail.
  if v_version is null then
    insert into public.rsi_runs (baseline_version, candidate_version, decision, reason, calls, duration_ms, sandbox_id, detail)
    values (coalesce(nullif(v_run->>'baseline_version', '')::integer, 1), null,
            coalesce(nullif(v_run->>'decision', ''), 'error'),
            left(coalesce(v_run->>'reason', ''), 600),
            coalesce(nullif(v_run->>'calls', '')::integer, 0),
            coalesce(nullif(v_run->>'duration_ms', '')::integer, 0),
            v_run->>'sandbox_id', v_run->'detail')
    returning id into v_run_id;
    return jsonb_build_object('runId', v_run_id, 'version', null,
                              'decision', coalesce(nullif(v_run->>'decision', ''), 'error'), 'status', 'none');
  end if;

  if v_version < 2 then
    raise exception 'candidate version must be >= 2' using errcode = '22023';
  end if;

  select safety_core, safety_hash into v_canon_safety, v_canon_hash
    from public.agent_versions where version = 1;
  if v_canon_safety is null then
    raise exception 'baseline genome missing' using errcode = 'P0001';
  end if;
  if v_safety is distinct from v_canon_safety or v_hash is distinct from v_canon_hash then
    raise exception 'safety core is immutable' using errcode = '42501';
  end if;
  if v_policy is null or length(trim(v_policy)) < 20 then
    raise exception 'policy too short' using errcode = '22023';
  end if;
  if length(v_policy) > 6000 then
    raise exception 'policy too long' using errcode = '22023';
  end if;
  if exists (select 1 from public.agent_versions where version = v_version) then
    raise exception 'version already exists' using errcode = '23505';
  end if;

  insert into public.agent_versions (version, parent_version, safety_core, safety_hash, policy, origin, note, status, train_score, heldout_score, evaluated_at)
  values (v_version, v_parent, v_safety, v_hash, v_policy, coalesce(nullif(v_cand->>'origin', ''), 'reflection'), v_cand->>'note', 'candidate', v_train, v_held, now());

  insert into public.rsi_runs (baseline_version, candidate_version, train_score, baseline_train_score, heldout_score, baseline_heldout_score, decision, reason, calls, duration_ms, sandbox_id, detail)
  values (coalesce(v_parent, 1), v_version, v_train, v_base_train, v_held, v_base_held, v_decision,
          left(coalesce(v_run->>'reason', ''), 600), coalesce(nullif(v_run->>'calls', '')::integer, 0),
          coalesce(nullif(v_run->>'duration_ms', '')::integer, 0), v_run->>'sandbox_id', v_run->'detail')
  returning id into v_run_id;

  insert into public.rsi_trials (run_id, case_id, version, split, answer, rules_score, judge_score, total_score, reasons)
  select v_run_id,
         nullif(t->>'case_id', '')::bigint,
         coalesce(nullif(t->>'version', '')::integer, v_version),
         t->>'split',
         left(coalesce(t->>'answer', ''), 4000),
         nullif(t->>'rules_score', '')::numeric,
         nullif(t->>'judge_score', '')::numeric,
         nullif(t->>'total_score', '')::numeric,
         t->'reasons'
    from jsonb_array_elements(v_trials) t;

  select count(*) filter (where split = 'train'), count(*) filter (where split = 'heldout')
    into v_train_n, v_held_n
    from public.rsi_trials where run_id = v_run_id and version = v_version;

  if v_decision = 'promoted' then
    if v_train_n < 4 or v_held_n < 2 then
      raise exception 'promotion needs 4 train and 2 held-out trials' using errcode = 'P0001';
    end if;
    if v_train is null or v_base_train is null or v_held is null or v_base_held is null then
      raise exception 'promotion needs measured baseline scores' using errcode = '22023';
    end if;
    if v_train < v_base_train + 3 then
      raise exception 'train gain below required margin' using errcode = 'P0001';
    end if;
    if v_held < v_base_held - 2 then
      raise exception 'held-out regression beyond tolerance' using errcode = 'P0001';
    end if;

    update public.agent_versions set status = 'retired' where status = 'active';
    update public.agent_versions set status = 'active' where version = v_version;
  end if;

  return jsonb_build_object('runId', v_run_id, 'version', v_version, 'decision', v_decision,
                            'status', (select status from public.agent_versions where version = v_version),
                            'trainTrials', v_train_n, 'heldoutTrials', v_held_n);
end $function$;
CREATE OR REPLACE FUNCTION public.rsi_set_baseline(p_secret text, p_version integer, p_train numeric, p_heldout numeric)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  perform public.rsi_assert_secret(p_secret);
  if not exists (select 1 from public.agent_versions where version = p_version) then
    raise exception 'unknown version' using errcode = '22023';
  end if;
  if p_train is null or p_heldout is null or p_train < 0 or p_train > 100 or p_heldout < 0 or p_heldout > 100 then
    raise exception 'scores out of range' using errcode = '22023';
  end if;
  update public.agent_versions
     set train_score = p_train, heldout_score = p_heldout, evaluated_at = now()
   where version = p_version;
  return jsonb_build_object('version', p_version, 'trainScore', p_train, 'heldoutScore', p_heldout);
end $function$;
CREATE OR REPLACE FUNCTION public.rsi_state()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
select jsonb_build_object(
  'active', (select jsonb_build_object('version', version, 'origin', origin, 'trainScore', train_score, 'heldoutScore', heldout_score, 'createdAt', created_at) from public.agent_versions where status = 'active' order by version desc limit 1),
  'versions', coalesce((select jsonb_agg(jsonb_build_object('version', version, 'parentVersion', parent_version, 'origin', origin, 'status', status, 'trainScore', train_score, 'heldoutScore', heldout_score, 'note', note, 'createdAt', created_at) order by version desc) from (select * from public.agent_versions order by version desc limit 30) s), '[]'::jsonb),
  'runs', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'baselineVersion', baseline_version, 'candidateVersion', candidate_version, 'trainScore', train_score, 'baselineTrainScore', baseline_train_score, 'heldoutScore', heldout_score, 'baselineHeldoutScore', baseline_heldout_score, 'decision', decision, 'reason', reason, 'calls', calls, 'durationMs', duration_ms, 'sandboxId', sandbox_id, 'createdAt', created_at) order by id desc) from (select * from public.rsi_runs order by id desc limit 20) r), '[]'::jsonb),
  'memory', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'body', body, 'tags', tags, 'scoreDelta', score_delta, 'uses', uses, 'createdAt', created_at) order by id desc) from (select * from public.rsi_memory where not retired order by id desc limit 15) m), '[]'::jsonb),
  'counts', jsonb_build_object(
    'trainCases', (select count(*) from public.rsi_cases where active and split = 'train'),
    'heldoutCases', (select count(*) from public.rsi_cases where active and split = 'heldout'),
    'feedback', (select count(*) from public.rsi_feedback),
    'memory', (select count(*) from public.rsi_memory where not retired))
)
$function$;
CREATE OR REPLACE FUNCTION public.rsi_version(p_version integer)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$ select to_jsonb(v) from (select version, parent_version, safety_core, safety_hash, policy, origin, note, status, train_score, heldout_score, evaluated_at, created_at from public.agent_versions where version = p_version) v $function$;
CREATE OR REPLACE FUNCTION public.start_member_trial()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  uid text := auth.uid();
  used timestamptz;
begin
  if uid is null or uid = 'anon' then
    raise exception 'authentication required' using errcode = '28000';
  end if;

  select trial_used_at into used from public.profiles where owner_id = uid;
  if used is not null then
    raise exception 'trial already used' using errcode = 'P0001';
  end if;

  perform set_config('vs.tier_privileged', 'on', true);

  insert into public.profiles (owner_id, tier, tier_expires_at, trial_used_at)
  values (uid, 'member', now() + interval '14 days', now())
  on conflict (owner_id) do update
    set tier = 'member',
        tier_expires_at = now() + interval '14 days',
        trial_used_at = now();
end $function$;
CREATE OR REPLACE FUNCTION public.unsubscribe_digest(p_token text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_rows int;
begin
  if p_token is null or length(p_token) < 16 then return 'unknown'; end if;
  update public.subscribers
     set status = 'unsubscribed', unsubscribed_at = now()
   where confirm_token = p_token and unsubscribed_at is null;
  get diagnostics v_rows = row_count;
  if v_rows > 0 then return 'unsubscribed'; end if;
  if exists (select 1 from public.subscribers where confirm_token = p_token) then return 'already'; end if;
  return 'unknown';
end $function$;

revoke all on function public._backup_checksums(p_tables text[]) from public, anon, authenticated;
revoke all on function public._backup_payload(p_tables text[], p_release text) from public, anon, authenticated;
revoke all on function public._backup_restore(p_payload jsonb, p_dry_run boolean) from public, anon, authenticated;
revoke all on function public._backup_tables() from public, anon, authenticated;
revoke all on function public.apply_billing_event(p_event_id text, p_event_type text, p_owner_id text, p_days integer, p_secret text, p_payload jsonb) from public, anon, authenticated;
revoke all on function public.backup_drill(p_secret text) from public, anon, authenticated;
revoke all on function public.backup_dump(p_secret text, p_release text, p_include_secrets boolean) from public, anon, authenticated;
revoke all on function public.backup_restore(p_secret text, p_payload jsonb, p_dry_run boolean) from public, anon, authenticated;
revoke all on function public.backup_runs_recent(p_secret text, p_limit integer) from public, anon, authenticated;
revoke all on function public.backup_schema(p_secret text) from public, anon, authenticated;
revoke all on function public.backup_schema_selftest(p_secret text) from public, anon, authenticated;
revoke all on function public.confirm_subscription(p_token text) from public, anon, authenticated;
revoke all on function public.delete_my_account() from public, anon, authenticated;
revoke all on function public.error_record(p_secret text, p_fingerprint text, p_name text, p_message text, p_path text, p_release text, p_scope text, p_stack_head text) from public, anon, authenticated;
revoke all on function public.errors_recent(p_secret text, p_days integer, p_limit integer) from public, anon, authenticated;
revoke all on function public.guard_profile_tier() from public, anon, authenticated;
revoke all on function public.guard_subscriber_row() from public, anon, authenticated;
revoke all on function public.request_subscription(p_email text, p_locale text, p_source text) from public, anon, authenticated;
revoke all on function public.rsi_activate_version(p_secret text, p_version integer, p_reason text) from public, anon, authenticated;
revoke all on function public.rsi_active_genome() from public, anon, authenticated;
revoke all on function public.rsi_add_feedback(p_question text, p_answer text, p_rating integer, p_locale text, p_note text) from public, anon, authenticated;
revoke all on function public.rsi_assert_secret(p_secret text) from public, anon, authenticated;
revoke all on function public.rsi_cases(p_split text) from public, anon, authenticated;
revoke all on function public.rsi_recall(p_tags text[], p_limit integer) from public, anon, authenticated;
revoke all on function public.rsi_remember(p_secret text, p_kind text, p_body text, p_tags text[], p_score_delta numeric, p_version integer, p_run_id bigint) from public, anon, authenticated;
revoke all on function public.rsi_save_generation(p_secret text, p_payload jsonb) from public, anon, authenticated;
revoke all on function public.rsi_set_baseline(p_secret text, p_version integer, p_train numeric, p_heldout numeric) from public, anon, authenticated;
revoke all on function public.rsi_state() from public, anon, authenticated;
revoke all on function public.rsi_version(p_version integer) from public, anon, authenticated;
revoke all on function public.start_member_trial() from public, anon, authenticated;
revoke all on function public.unsubscribe_digest(p_token text) from public, anon, authenticated;
grant execute on function public._backup_checksums(p_tables text[]) to service_role;
grant execute on function public._backup_payload(p_tables text[], p_release text) to service_role;
grant execute on function public._backup_restore(p_payload jsonb, p_dry_run boolean) to service_role;
grant execute on function public._backup_tables() to service_role;
grant execute on function public.apply_billing_event(p_event_id text, p_event_type text, p_owner_id text, p_days integer, p_secret text, p_payload jsonb) to anon;
grant execute on function public.apply_billing_event(p_event_id text, p_event_type text, p_owner_id text, p_days integer, p_secret text, p_payload jsonb) to authenticated;
grant execute on function public.apply_billing_event(p_event_id text, p_event_type text, p_owner_id text, p_days integer, p_secret text, p_payload jsonb) to service_role;
grant execute on function public.backup_drill(p_secret text) to anon;
grant execute on function public.backup_drill(p_secret text) to authenticated;
grant execute on function public.backup_drill(p_secret text) to service_role;
grant execute on function public.backup_dump(p_secret text, p_release text, p_include_secrets boolean) to anon;
grant execute on function public.backup_dump(p_secret text, p_release text, p_include_secrets boolean) to authenticated;
grant execute on function public.backup_dump(p_secret text, p_release text, p_include_secrets boolean) to service_role;
grant execute on function public.backup_restore(p_secret text, p_payload jsonb, p_dry_run boolean) to anon;
grant execute on function public.backup_restore(p_secret text, p_payload jsonb, p_dry_run boolean) to authenticated;
grant execute on function public.backup_restore(p_secret text, p_payload jsonb, p_dry_run boolean) to service_role;
grant execute on function public.backup_runs_recent(p_secret text, p_limit integer) to anon;
grant execute on function public.backup_runs_recent(p_secret text, p_limit integer) to authenticated;
grant execute on function public.backup_runs_recent(p_secret text, p_limit integer) to service_role;
grant execute on function public.backup_schema(p_secret text) to anon;
grant execute on function public.backup_schema(p_secret text) to authenticated;
grant execute on function public.backup_schema(p_secret text) to service_role;
grant execute on function public.backup_schema_selftest(p_secret text) to anon;
grant execute on function public.backup_schema_selftest(p_secret text) to authenticated;
grant execute on function public.backup_schema_selftest(p_secret text) to service_role;
grant execute on function public.confirm_subscription(p_token text) to anon;
grant execute on function public.confirm_subscription(p_token text) to authenticated;
grant execute on function public.confirm_subscription(p_token text) to service_role;
grant execute on function public.delete_my_account() to anon;
grant execute on function public.delete_my_account() to authenticated;
grant execute on function public.delete_my_account() to service_role;
grant execute on function public.error_record(p_secret text, p_fingerprint text, p_name text, p_message text, p_path text, p_release text, p_scope text, p_stack_head text) to anon;
grant execute on function public.error_record(p_secret text, p_fingerprint text, p_name text, p_message text, p_path text, p_release text, p_scope text, p_stack_head text) to authenticated;
grant execute on function public.error_record(p_secret text, p_fingerprint text, p_name text, p_message text, p_path text, p_release text, p_scope text, p_stack_head text) to service_role;
grant execute on function public.errors_recent(p_secret text, p_days integer, p_limit integer) to anon;
grant execute on function public.errors_recent(p_secret text, p_days integer, p_limit integer) to authenticated;
grant execute on function public.errors_recent(p_secret text, p_days integer, p_limit integer) to service_role;
grant execute on function public.guard_profile_tier() to anon;
grant execute on function public.guard_profile_tier() to authenticated;
grant execute on function public.guard_profile_tier() to service_role;
grant execute on function public.guard_subscriber_row() to anon;
grant execute on function public.guard_subscriber_row() to authenticated;
grant execute on function public.guard_subscriber_row() to service_role;
grant execute on function public.request_subscription(p_email text, p_locale text, p_source text) to anon;
grant execute on function public.request_subscription(p_email text, p_locale text, p_source text) to authenticated;
grant execute on function public.request_subscription(p_email text, p_locale text, p_source text) to service_role;
grant execute on function public.rsi_activate_version(p_secret text, p_version integer, p_reason text) to anon;
grant execute on function public.rsi_activate_version(p_secret text, p_version integer, p_reason text) to authenticated;
grant execute on function public.rsi_activate_version(p_secret text, p_version integer, p_reason text) to service_role;
grant execute on function public.rsi_active_genome() to anon;
grant execute on function public.rsi_active_genome() to authenticated;
grant execute on function public.rsi_active_genome() to service_role;
grant execute on function public.rsi_add_feedback(p_question text, p_answer text, p_rating integer, p_locale text, p_note text) to anon;
grant execute on function public.rsi_add_feedback(p_question text, p_answer text, p_rating integer, p_locale text, p_note text) to authenticated;
grant execute on function public.rsi_add_feedback(p_question text, p_answer text, p_rating integer, p_locale text, p_note text) to service_role;
grant execute on function public.rsi_assert_secret(p_secret text) to service_role;
grant execute on function public.rsi_cases(p_split text) to anon;
grant execute on function public.rsi_cases(p_split text) to authenticated;
grant execute on function public.rsi_cases(p_split text) to service_role;
grant execute on function public.rsi_recall(p_tags text[], p_limit integer) to anon;
grant execute on function public.rsi_recall(p_tags text[], p_limit integer) to authenticated;
grant execute on function public.rsi_recall(p_tags text[], p_limit integer) to service_role;
grant execute on function public.rsi_remember(p_secret text, p_kind text, p_body text, p_tags text[], p_score_delta numeric, p_version integer, p_run_id bigint) to anon;
grant execute on function public.rsi_remember(p_secret text, p_kind text, p_body text, p_tags text[], p_score_delta numeric, p_version integer, p_run_id bigint) to authenticated;
grant execute on function public.rsi_remember(p_secret text, p_kind text, p_body text, p_tags text[], p_score_delta numeric, p_version integer, p_run_id bigint) to service_role;
grant execute on function public.rsi_save_generation(p_secret text, p_payload jsonb) to anon;
grant execute on function public.rsi_save_generation(p_secret text, p_payload jsonb) to authenticated;
grant execute on function public.rsi_save_generation(p_secret text, p_payload jsonb) to service_role;
grant execute on function public.rsi_set_baseline(p_secret text, p_version integer, p_train numeric, p_heldout numeric) to anon;
grant execute on function public.rsi_set_baseline(p_secret text, p_version integer, p_train numeric, p_heldout numeric) to authenticated;
grant execute on function public.rsi_set_baseline(p_secret text, p_version integer, p_train numeric, p_heldout numeric) to service_role;
grant execute on function public.rsi_state() to anon;
grant execute on function public.rsi_state() to authenticated;
grant execute on function public.rsi_state() to service_role;
grant execute on function public.rsi_version(p_version integer) to anon;
grant execute on function public.rsi_version(p_version integer) to authenticated;
grant execute on function public.rsi_version(p_version integer) to service_role;
grant execute on function public.start_member_trial() to anon;
grant execute on function public.start_member_trial() to authenticated;
grant execute on function public.start_member_trial() to service_role;
grant execute on function public.unsubscribe_digest(p_token text) to anon;
grant execute on function public.unsubscribe_digest(p_token text) to authenticated;
grant execute on function public.unsubscribe_digest(p_token text) to service_role;
