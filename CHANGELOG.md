# Changelog

All notable changes to this project. Versions follow [semantic versioning](https://semver.org/),
and every release is tagged `vX.Y.Z` so a deployed build can be traced to a commit.

The `0.x` line was the build-out of the site; `1.0.0-rc.1` was the first release
candidate and `1.0.0-rc.2` adds the last piece of operations that was missing
(backup, restore, drill). Both mean the same thing: the code is complete, the
outstanding items are operator decisions (keys, legal entity, data licence, and a
backup schedule that runs somewhere other than a laptop) rather than features.

## [1.0.0-rc.2] — 2026-12-11

The gap this closes was the only one where "something went wrong" meant "the data
is gone": there was no dump, no restore path and no way to know either worked.

### Added

- **`npm run db:backup`** — one gzipped JSON object per dump: every row of the
  fourteen product tables, a `counts` block, a per-table `checksums` block (md5 of
  the canonical jsonb text of the rows), a release stamp and a timestamp, plus a
  standard `shasum` sidecar. Written under `var/backups/` with mode `0600`.
  `app_secrets` is excluded unless `--with-secrets` is passed, because those values
  also live in the environment and a dump should not carry the payment secret.
- **`npm run db:restore`** — dry run by default; `--apply --yes` to perform it.
  Verifies the sidecar hash, refuses payloads whose counts or table list do not add
  up (`lib/backup-format.js`), then lets the database do the work: delete
  child-first, re-insert with `OVERRIDING SYSTEM VALUE`, reset every identity
  sequence above the restored maximum, recompute all checksums and raise on a
  mismatch — so a failure rolls the entire restore back.
- **`npm run db:drill`** — the restore path against live data with the commit
  replaced by a deliberate `raise`. 88 rows / 15 tables, checksums matched, 14 ms,
  rolled back. Safe to schedule; leaves one audit row.
- **`backup_runs`** — audit table for every dump, restore and drill, including
  failures, read back with `npm run db:runs`. Deliberately outside the dump so a
  restore cannot erase its own record.
- **`db/schema.sql`, generated** — 16 tables, every constraint, index, RLS flag,
  policy, table grant and 31 function bodies with their `REVOKE`/`GRANT`.
  `npm run db:schema` regenerates it, `--check` fails on drift, and `--verify`
  replays it into a throwaway schema and counts what survived (16 tables,
  31 functions) before dropping it.
- **`db/migrations/2026-12-11-backup-and-drill.sql`** and `db/README.md` — the DDL
  as history, and an explicit list of what the snapshot does *not* capture.

### Security

- The four internal helpers (`_backup_tables`, `_backup_checksums`,
  `_backup_payload`, `_backup_restore`) are `REVOKE`d from `public`, `anon` and
  `authenticated`. PostgreSQL grants `EXECUTE` to `PUBLIC` by default, so without
  that line the function that deletes every row would have been reachable with the
  publishable key. A unit test asserts the grant never comes back.
- No new HTTP endpoint. The dumps run over the existing secret-gated RPC surface,
  so there is no new URL that exports the database.

### Verified

- Unit tests 98 → 111 (payload validation, naming, sidecar format, schema-snapshot
  and script invariants). Lint 0/0, E2E unchanged at 104/104.
- Live drill and a live restore against the production database: 86 rows restored,
  checksums matched, sequences realigned.

## [1.0.0-rc.1] — 2026-12-11

### Added

- **Error tracking** — `error_groups` table with RLS enabled and no client grants,
  written through a `SECURITY DEFINER` function behind the studio secret.
  Failures are grouped by a normalised fingerprint (`lib/error-store.js`), so ids,
  uuids, hex addresses, query strings and quoted values do not split one bug into
  fifty rows. `/studio/errors` lists groups with hit counts, first/last seen, path,
  release stamp and the head of the stack; `/api/errors` serves the same data to a
  caller holding the studio token. Rows older than 90 days are pruned on write.
- **`lib/version.js`** plus `tests/unit/version.test.mjs` — one release number for
  the bundle, kept equal to `package.json` by a test rather than by discipline.
  `APP_RELEASE` overrides the stamp for CI builds.
- **Deep RSI sample** — `sample: "deep"` runs the whole evaluation set
  (28 train / 13 held-out, ~164 model calls, ~29 minutes).

### Changed

- **RSI evaluation set grew from 12 to 41 cases** (8→28 train, 4→13 held-out).
  Every graded tag now appears in both splits, and each hard-fail category
  (hallucination, medical, minor) has at least two train cases and one held-out
  case. The 12-case set put the scoring noise (±3) at the same magnitude as the
  +3 promotion margin, so the gate could not distinguish a real improvement from
  jitter.
- **Case sampling is now evenly spaced instead of "the first N rows"**
  (`pickEvenly` in `lib/rsi/loop.js`). The old behaviour never measured cases added
  later and let a policy be tuned to the same eight visible questions.
- **Sampling tiers**: balanced 6/3 (~3 min), full 14/6 (~7 min), deep 28/13 (~29 min).
  The route's per-request caps went from 12/6 to 28/13.
- **Sandbox budget defaults** raised from 60 calls / 8 min to 180 calls / 35 min,
  because a deep run needs 164 and used to abort two thirds of the way through.
- The held-out split gained a score question: the 100-point rule was previously
  only ever verified on cases the mutation step could see.

### Fixed

- A fingerprint that stripped quoted values but not query strings left an invisible
  marker behind, splitting groups that differed only by a tracking parameter.
- `recordError` accepted a whitespace-only message and sent it to the database
  instead of treating it as empty.

### Operations

- `robots.txt` and the `X-Robots-Tag` header cover `/studio/errors`.
- README rewritten: shipped-vs-not-live status tables, payments, email, account
  rights, the RSI chapter with its real measured results, environment variable
  reference, roadmap ordered by what blocks revenue.

## [0.1.0] — 2026-12-10

Initial build: editorial site, search, wine reviews, vintages, regions, accounts,
membership tiers, cellar, tasting diary, editorial studio with database-enforced
moderation, local Ollama sommelier, RSI loop, MCP server, PWA, six locales.
