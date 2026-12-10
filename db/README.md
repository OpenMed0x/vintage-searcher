# `db/` — the database, as files

The product runs on one WorkBuddy Cloud Postgres instance. Nothing in this
directory is loaded by Next.js at runtime; it exists so that "rebuild the
database" is a procedure rather than a memory of a chat.

```
db/
  schema.sql                          generated from the live catalog, committed
  migrations/2026-12-11-backup-and-drill.sql
                                      the backup, restore, drill and schema functions
```

## Why a schema snapshot at all

A data dump restores rows. It cannot rebuild a table, a policy or a function, so
a dump alone is not a disaster-recovery plan. `schema.sql` is the other half:
tables, column types and defaults, primary keys, foreign keys, check constraints,
indexes, row level security, every policy, the table grants, all 31 function
bodies, and every `REVOKE`/`GRANT` on those functions.

It is generated, not written:

```bash
npm run db:schema            # rewrite db/schema.sql from the live database
npm run db:schema -- --check # exit 1 if the committed copy has drifted
npm run db:schema -- --verify
                             # replay the generated SQL into a throwaway schema,
                             # count what came back, then drop it
```

`--verify` is the one that matters. It takes the generated text, rewrites the
`public.` prefix to `vs_schema_check.`, executes the whole thing inside a scratch
schema, and reports how many tables and functions survived. If a future policy
syntax or function body stops being replayable, this fails on the machine that
changed it instead of on the day you need it.

Currently: **16 tables, 31 functions, replay clean.**

## Rebuilding from nothing

1. Apply `db/schema.sql` to an empty database (psql, or the platform SQL editor).
2. `npm run db:restore -- <dump>.json.gz --apply --yes`
3. Re-seed `app_secrets` from the environment. The dump deliberately excludes it,
   so a leaked dump cannot leak the Stripe webhook secret or the RSI key. Set
   `rsi_admin_secret` and `billing_webhook_secret` to the same values the app has
   in `RSI_ADMIN_SECRET` and `BILLING_DB_SECRET`.
4. `npm run db:drill` — the restore path proves itself before you trust it.

## What the snapshot does not capture

Being explicit, because each of these is a real gap rather than a detail:

- **Rows.** That is the dump's job, and dumps are never in git: they live under
  `var/backups/` (git-ignored, mode `0600`).
- **Roles.** `anon`, `authenticated` and `service_role` are created by the
  platform, not by this file.
- **Sequence current values.** Identity columns are re-created, and a restore sets
  each sequence above the restored maximum, but a snapshot on its own starts them
  at 1.
- **Extensions and `pg_cron`-style schedules.** None are used today; if one is
  added, it must be added here by hand as well.
- **Generated (`stored`) columns.** The generator handles identity and defaults
  only, because there are none. A future generated column would be dropped from
  the snapshot silently — check the generator before adding one.
- **`service_role` grants.** Functions created through the platform's SQL path
  inherit `EXECUTE` for `service_role`, which is the platform's own privileged
  role and is not reachable with the publishable key. The generator reproduces
  those grants as they are; `anon` and `authenticated` are revoked from every
  internal helper, which is the part that would otherwise be a hole.

## Access model

Every function that can read or rewrite the whole database is `SECURITY DEFINER`
and begins with `rsi_assert_secret(p_secret)`, the same gate the RSI loop and the
error log use. The helpers under them (`_backup_tables`, `_backup_checksums`,
`_backup_payload`, `_backup_restore`) are explicitly `REVOKE`d from `public`,
`anon` and `authenticated`:

```sql
revoke all on function public._backup_restore(jsonb, boolean) from public, anon, authenticated;
```

That line is not decoration. PostgreSQL grants `EXECUTE` to `PUBLIC` by default,
so without it the restore helper — which deletes every row — would be callable by
anyone holding the publishable key, which ships to every browser. `tests/unit/backup.test.mjs`
asserts that no such grant exists in the committed snapshot.

## Migrations

`schema.sql` is the current truth; `migrations/` is history. There is no runner,
because the platform applies DDL through its own SQL console and a half-built
migration framework would only add a second, unverified path. Each file is dated
and written so it can be pasted in as-is.

The files before 2026-12-11 were applied ad hoc and are not recoverable as
migrations; that is precisely why the snapshot exists.
