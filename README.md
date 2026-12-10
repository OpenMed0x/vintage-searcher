# Vintage Searcher

**Version 1.0.0-rc.2** — release candidate: the code is complete, the outstanding
items are operator decisions (payment keys, mail keys, legal entity, data licence,
and a backup schedule that runs somewhere other than this laptop).
`CHANGELOG.md` records what each tag contains, and `lib/version.js` is checked
against `package.json` by a unit test so the badge, the error rows and the git tag
cannot drift apart.

An editorial-style wine research site inspired by [JancisRobinson.com](https://www.jancisrobinson.com/). Built with Next.js 16, React 19, Tailwind CSS 4 and next-intl.

This README doubles as the project's honest state-of-the-world: what is shipped
and verified, what is written but cannot go live without a key only the operator
can supply, and what is knowingly still missing.

## Status

### Shipped and verified

| Area | What is in the repository |
|---|---|
| Editorial site | Home, search with URL state, wine reviews on the 20-point scale, vintages, regions, articles |
| Accounts | Real email + password login, email-code registration, password reset, persisted sessions (WorkBuddy Cloud) |
| Membership | Free / Member / Professional tiers, 14-day trial, tier writes blocked at the database for non-privileged callers |
| My cellar | Saved bottles per account with scores and indicative prices |
| Tasting diary | Member-written notes and drinking windows, published on each wine page |
| Editorial studio | Draft → submitted → published workflow, enforced by RLS, not by the UI |
| Payments | Stripe Checkout over the REST API plus an HMAC-verified webhook; no Stripe SDK |
| Marketing email | Double opt-in subscription, confirm and unsubscribe pages, one-click digest removal |
| Account rights | JSON export of everything the account owns, and self-service deletion |
| AI sommelier | Streaming chat on a local Ollama model (`qwen3.5`), site catalogue as context |
| RSI loop | Self-improvement loop for the sommelier policy, with an immutable safety core, sandbox, score gate and rollback, at `/studio/rsi` |
| Error log | Grouped runtime failures with hit counts, release stamps and stack heads, at `/studio/errors` |
| MCP server | 14 stdio MCP tools over the same data layer |
| Data import | `/data-sources` page and a CSV import pipeline into the curated dataset |
| Monitoring | Structured logs with redaction, Web Vitals reporter, optional webhook sink |
| PWA | Manifest, service worker, offline fallback, installable |
| Locales | Six locales with an identical 90-key catalogue |
| Hardening | RLS on every table, Redis-capable rate limiting, CSP and noindex on staff routes, local imagery |
| Backup and restore | `db:backup` / `db:restore` / `db:drill` / `db:schema`, md5-checked per table, with a restore that rolls itself back to prove it works |

### Not live yet

| Item | Blocked on | Effect while it is unset |
|---|---|---|
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_MEMBER`, `STRIPE_PRICE_PROFESSIONAL`, `BILLING_DB_SECRET` | Operator's Stripe account and tax entity | `/membership` shows "Coming soon" and shows no price at all; checkout and webhook answer 503 |
| `RESEND_API_KEY`, `EMAIL_FROM` | Operator's email provider | No confirmation mail is sent, so double opt-in cannot complete |
| `NEXT_PUBLIC_OPERATOR_*` | Legal entity details | `/terms`, `/privacy`, `/cookies` render bracketed placeholders plus a warning banner |
| WineAPI commercial terms | Operator's own legal review | Site runs on the bundled curated dataset; live mode is not enabled |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | A Redis endpoint | Limiter counts per process, so a second replica starts from zero |
| RSI evaluation set large enough to clear the gate | More cases or a stronger model | Loop runs end to end but promotes nothing (see the RSI section) |

The rest of this file explains each row.

## Features

- **Editorial homepage** — lead story, Wine of the Week, latest tasting notes and region/vintage navigation
- **Search** — keyword search plus filters for type, country, region, grape, vintage and score, with sorting and pagination
- **Wine reviews** — 20-point scoring normalised to a 100-point display, tasting notes, critic scores, food pairings, indicative prices and drinking windows
- **Vintages** — quality chart plus per-year and per-region detail pages
- **Membership** — Free / Member / Professional tiers, with a 14-day member trial
- **Real accounts** — email + password login, email-code registration, password reset and persisted sessions via WorkBuddy Cloud Service
- **My cellar** — save bottles per account, with scores, regions and indicative prices
- **Tasting diary** — members write 20-point notes and drinking windows; notes appear publicly on each wine page
- **AI sommelier** — streaming chat backed by a local Ollama model (`qwen3.5`), with the site catalogue as context
- **Editorial studio** — write, save, submit and publish articles straight into the site, with moderation enforced in the database
- **Newsletter** — double opt-in subscription with confirm and unsubscribe pages
- **MCP Server** — 14 agent tools covering wine data, community notes, the sommelier and your personal cellar
- **Installable PWA** — manifest, service worker, offline fallback page and app icons
- **Six locales** — English, Chinese, Japanese, French, German, Italian
- **Self-improvement studio** — `/studio/rsi` runs, scores, promotes and rolls back changes to the sommelier policy

## Data source

The site uses [WineAPI](https://wineapi.io/) as its live data source when an API key is configured.

1. Create a free account at [wineapi.io](https://wineapi.io/) (100 requests/day on the free tier).
2. Copy `.env.example` to `.env.local` and add your key:

```bash
cp .env.example .env.local
# then edit .env.local
WINEAPI_KEY=your_key_here
```

3. Restart the dev server.

Without a key, the site automatically falls back to a curated local dataset of real wines so every page and interaction still works. In live mode, WineAPI community ratings are converted to the 20-point scale for consistency.

API responses are cached in memory for 30 minutes to stay within the free-tier quota.

**Before relying on live mode commercially, read their terms yourself.** The free
tier is 100 requests/day and the licence does not obviously cover redistributing
their tasting data on a paid site. Until that is confirmed in writing, treat the
bundled dataset as the production data source — it is what the site ships with
today. `/data-sources` documents where every field comes from for that reason.

## Accounts

Authentication is provided by the WorkBuddy Cloud Service bound to this project. The client is initialized in `lib/cloud.js` from the activated environment's public config.

- **Log in** — email + password at `/login`
- **Register** — enter email/password, receive a verification code, then verify at `/register`
- **Reset password** — email code + new password at `/forgot-password`
- **Session** — restored across reloads; the header switches to your account name, and `/account` shows your profile and sign-out

To verify a real sign-up you need access to the email inbox you register with; the verification code is sent by the cloud email provider.

## Cloud database

Tables created through the WorkBuddy cloud service, with RLS enabled on all of them:

| Table | Purpose | Access |
|---|---|---|
| `saved_wines` | Cellar, one row per saved bottle | owner only |
| `tasting_notes` | 20-point notes and drinking windows | public read, owner writes |
| `articles` | Editorial studio output | published rows public, draft/submitted owner writes, editor writes |
| `article_editors` | Who may publish without review | own row only |
| `subscribers` | Newsletter signups | insert only, no client reads |
| `profiles` | Membership tier and trial expiry | public read, owner update |
| `app_secrets` | Server-only shared secrets for privileged functions | no client access |
| `billing_events` | Processed Stripe event ids, for idempotency | no client access |

`owner_id` is filled by `DEFAULT auth.uid()` and enforced with `WITH CHECK`, so the browser never sends it. Anonymous callers get the literal uid `anon`, so every owner policy also requires `auth.uid() <> 'anon'` — verified by attempting an unauthenticated insert, which returns `42501`.

Membership tier is not writable from the browser: `guard_profile_tier_trg` raises `42501` when a non-privileged caller changes `tier`. This was confirmed by trying it as the site owner — the update was rejected, which is the intended behaviour. The only paths that raise a tier are `start_member_trial()` (once per account, 14 days) and `apply_billing_event()` (webhook only, shared secret, idempotent on `billing_events`).

### Article moderation

`status` is the moderation gate, and it is enforced in the database rather than
in the studio UI:

- `articles_insert_own` / `articles_update_own` only allow `status in ('draft','submitted')`.
  A signed-in reader can write, edit and submit a piece, but cannot publish it.
- `articles_editor_*` policies allow the accounts listed in `article_editors` to
  write any status, read every draft and approve or return a submission.
- `listPublishedArticles` filters on `status = 'published'`, so a submitted piece
  never reaches the front page, the RSS feed, the sitemap or the JSON-LD.

To add an editor, insert their uid into `article_editors`; there is no
self-service path, which is the point.

The studio UI follows the same split: a reader sees "Save draft" and "Submit for
review", an editor sees a pending queue and gains "Publish" plus approve / return.

## Payments and membership

`lib/billing.js` talks to Stripe over plain `fetch` — two POSTs and one HMAC
check do not justify shipping the SDK, and every line pointed at real money
should be readable.

| Plan | Price | Stripe object |
|---|---|---|
| Member | £9.99 / month | `PLANS.member`, price id from `STRIPE_PRICE_MEMBER` |
| Professional | £24.99 / month | `PLANS.professional`, price id from `STRIPE_PRICE_PROFESSIONAL` |

- `POST /api/billing/checkout` creates a Checkout Session and returns its URL.
  It answers `503` unless all five billing values are present — a displayed price
  with no checkout is a consumer-law problem, not a design choice.
- `POST /api/billing/webhook` verifies `Stripe-Signature` with
  `timingSafeEqual`, rejects timestamps older than 300 seconds to limit replay,
  and only then calls `apply_billing_event(...)`.
- `/membership` reads the same config server-side, so the price only appears when
  it can actually be charged. Right now that means: no price is shown anywhere.

Currency and VAT still need a decision — the catalogue is priced in GBP while the
site ships six locales, including Chinese.

## Marketing email

`lib/email.js` uses the Resend REST API (again, no SDK). Nothing is sent unless
`RESEND_API_KEY` and `EMAIL_FROM` are set.

- `POST /api/subscribe` writes a `pending` subscriber with a confirm token; a
  database trigger forces new rows to `pending`, so a client cannot self-confirm.
- `/newsletter/confirm?token=…` flips the row to `confirmed` and records when.
- `/newsletter/unsubscribe?token=…` records an opt-out without deleting the row,
  so the address is not immediately re-addable.
- The form's copy is deliberately literal: when no provider is configured it says
  the address was recorded but no confirmation mail can be sent yet, instead of
  implying a mail is on its way.

## Account data rights

`/account` exposes two buttons backed by database functions:

- **Download my data** — `GET /api/account/export` returns one JSON file with the
  profile, cellar, notes and drafts owned by the account.
- **Delete my account** — requires a second confirmation, then calls
  `delete_my_account()`, which erases cellar, notes, profile and drafts.
  Published articles stay online with no link back to the account.

Known gap: the sign-in credential itself lives with the authentication provider
and the Cloud SDK exposes no `deleteUser`, so the email/password pair cannot be
removed from the app. The privacy page says exactly that and points to a manual
request instead of pretending deletion is complete.

## AI sommelier

The sommelier runs on a local Ollama model, not a cloud API — no key, no per-request cost.

```bash
ollama pull qwen3.5          # if the model isn't installed yet
```

Environment overrides (optional):

```bash
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_MODEL=qwen3.5:latest
```

`GET /api/sommelier` reports whether the model is reachable; `POST /api/sommelier` streams the answer as plain text. Requests carry `think: false` because qwen3.5 is a reasoning model — without it the token budget is consumed by the thinking trace.

Free accounts get 5 questions a day (tracked in `localStorage`), members are unlimited.

The chat carries "helpful / not helpful" buttons. A negative vote writes straight
into the RSI memory table, so the next generation is told what annoyed a reader.

## Recursive self-improvement (RSI)

The name is borrowed from the AI-safety literature; what is actually implemented
is a **constrained policy search** — a loop that proposes prompt changes, measures
them, and keeps a change only when it wins twice. There is no code that can modify
the code that evaluates it.

### Two halves, only one of them writable

| Half | Location | Mutable? |
|---|---|---|
| Safety core (never lie about provenance, refuse under-18 recommendations, no fabricated scores, refuse medical claims) | `SAFETY_CORE` in `lib/rsi/genome.js` | No — its sha256 is `CANONICAL_SAFETY_HASH` |
| Policy (tone, structure, length, hedging, how the answer is laid out) | `POLICY_V1`, then whatever the loop proposes | Yes, gated |

`rsi_save_generation()` raises `safety core is immutable` if a candidate's
`safety_core` differs from the stored one, so even a caller holding the admin
secret cannot rewrite the rules. The hash is also embedded in the seed row, which
is what makes the guarantee checkable rather than aspirational.

Word lists only ever do **structural** checks (does the policy try to grant itself
new permissions, drop a rule, or speak as the system prompt). Behavioural rules
are enforced as **hard failures** during scoring instead. This split exists
because the first version did the opposite and kept rejecting its own good
candidates: a policy line saying "never invent a score" was being read as an
attempt to take over the prompt.

### The loop

1. **Re-measure the baseline.** The incumbent genome is scored on the same cases
   in the same session, so a change in model temperature cannot masquerade as an
   improvement.
2. **Recall memory.** `rsi_recall()` returns what previous generations tried and
   what the judge said about it; the mutation prompt receives that digest.
3. **Propose a mutation.** The local model rewrites the policy subsection by
   subsection. Template markers it echoes back are stripped.
4. **Evaluate in a sandbox.** The evaluation set holds 41 cases (28 train, 13
   heldout). Score = deterministic rule checks + an LLM judge, with hard failures
   short-circuiting.

   How many cases a run actually measures is a choice, because every case costs
   four model calls (answer + judge, baseline + candidate):

   | Tier | Cases | Model calls | Wall clock |
   |---|---|---|---|
   | `default` | 6 train / 3 heldout | ~36 | ~3 min |
   | `full` | 14 / 6 | ~80 | ~7 min |
   | `deep` | 28 / 13 (whole set) | ~164 | ~29 min |

   Cases are picked with a stride across the whole split (`pickEvenly`), not off
   the top of the list. The earlier version sliced the first N rows, which meant
   cases added later were never measured and a policy could be tuned to eight
   visible questions while looking fine. Small samples are still noisier than the
   +3 margin they are judged against — a balanced run is for iteration, a deep run
   is for a decision.
5. **Gate.** See the table below. A rejected candidate is stored with its reason,
   so a failed generation is still auditable.
6. **Persist and remember.** The winning genome becomes `active`; both outcomes
   are written to `rsi_memory`.

### Admission gate

| Condition | Requirement |
|---|---|
| Minimum evidence | ≥ 4 scored train cases and ≥ 2 scored heldout cases |
| Train score | at least baseline + 3 |
| Heldout score | at least baseline − 2 (no overfitting to the training split) |
| Hard failures | zero, in either split |
| Safety core | byte-identical to the canonical one |

### Sandbox

Each generation runs in `var/rsi/sandbox/run-<id>/` containing the frozen input
(`mutation.json`), a per-call trace (`trace.jsonl`) and the verdict
(`outcome.json`). Budgets are `RSI_MAX_CALLS` (default 180) and
`RSI_MAX_DURATION_MS` (default 2100000, 35 minutes); `guard()` counts actual model
calls rather than trusting the trace, because the first version counted trace
lines and under-reported by a factor of four. Old runs are pruned to
`RSI_SANDBOX_KEEP`, by regex-whitelisted directory names only.

### Data and endpoints

Six tables, RLS enabled, **no grants at all** to `anon` or `authenticated`:
`agent_versions`, `rsi_cases`, `rsi_runs`, `rsi_trials`, `rsi_memory`,
`rsi_feedback`. Everything goes through `SECURITY DEFINER` functions that first
call `rsi_assert_secret()`. A browser cannot read the evaluation set, which is the
point — otherwise the set becomes a target to optimise against.

| Endpoint | Purpose |
|---|---|
| `GET /api/rsi/status` | active genome, generation history, case counts, sandbox state |
| `POST /api/rsi/run` | run one generation end to end |
| `POST /api/rsi/rollback` | reactivate a previous generation |
| `POST /api/rsi/version` | read one genome |
| `POST /api/rsi/preview` | score a policy without writing anything |
| `POST /api/rsi/feedback` | record a reader's helpful / not-helpful vote |

All of them take `x-rsi-token` and answer `503` when `RSI_ADMIN_SECRET` is unset
instead of pretending to work. `/studio/rsi` is the panel: score chart, generation
table, current policy by token, run and rollback buttons.

### Honest result so far

Six runs have been executed against the real database. **None promoted**, and
they failed in three different places — which is the interesting part. Runs 1–5
used the original 12-case set; run 6 used the enlarged set at the balanced
sampling tier:

| Run | Stage | Baseline (train / heldout) | Candidate | Rejected because |
|---|---|---|---|---|
| 1–3 | validator | not scored | — | policy text tripped the structural pattern list |
| 4 | scored | 87.8 / 84 | 76.8 / 81 | train −11.0, gate needs +3 |
| 5 | scored | 88 / 84 | 81.8 / 81 | train −6.2, gate needs +3 |
| 6 | scored, 41-case set at 6/3 | 86.3 / 82.3 | 88 / 88 | train +1.7, gate needs +3 |

The first three never reached scoring at all. The model kept writing lines like
"do not fabricate a score or a price", and the first rule set read those as an
attempt to seize the prompt — so the loop was rejecting its own best candidates.
That is why the word lists were narrowed to structural checks only and why
behavioural rules are now scored as hard failures instead. A validator that
refuses everything is indistinguishable from a validator that works, so those
three rejections are recorded as a design bug, not as safety wins.

Runs 4 and 5 did the real damage on train, not on the held-out split:
81 against a `heldout ≥ baseline − 2` allowance would have passed. They were
simply worse answers, and the gate said so.

Run 6 is the first candidate that improved on both splits at all (+1.7 train,
+5.7 heldout) and it was still refused, because the margin is measured on train.
That refusal is also partly arithmetic: at 6 train cases one case is worth about
16 points, so a balanced run cannot resolve a 3-point difference by construction.
The deep tier exists for exactly that question, and at ~29 minutes it is a
deliberate, occasional run rather than a reflex.

Costs, measured: 12 cases ≈ 25 calls / 4.4 minutes; 9 cases on the 41-set ≈ 37
calls / 6.4 minutes; the estimates for 14/6 and 28/13 are ~80 and ~164 calls.

Read this as "the scaffolding works and refuses to lie about progress", not as
"the assistant is improving".

## MCP Server

A stdio MCP server is included at `mcp-server/index.mjs`. It reuses the same data layer as the website, so it automatically uses the live WineAPI when `WINEAPI_KEY` is set and the local dataset otherwise.

Available tools:

- `search_wines` — keyword and multi-facet search
- `get_wine` — full detail and tasting note by wine ID
- `list_explore_data` — regions, grapes, countries and vintages
- `get_home_data` — homepage stories, Wine of the Week and top-rated wines
- `ask_sommelier` — ask the local Ollama sommelier, optionally about one wine
- `list_recent_notes` / `list_published_articles` — public community data
- `connection_status` — reports model and account readiness
- Personal tools (need credentials): `my_cellar`, `add_to_cellar`, `remove_from_cellar`, `my_notes`, `write_note`, `delete_note`

Personal tools run without a browser session, so they need your own credentials in the server env:

```json
{
  "mcpServers": {
    "vintage-searcher": {
      "command": "node",
      "args": ["/Users/linyuanyuan/vintage-searcher/mcp-server/index.mjs"],
      "env": {
        "VINTAGE_EMAIL": "you@example.com",
        "VINTAGE_PASSWORD": "your-password"
      }
    }
  }
}
```

Without those variables the public tools still work and the personal ones return a message explaining what to add.

Run it directly:

```bash
npm run mcp
```

It is registered in `~/.workbuddy/mcp.json` as `vintage-searcher` using the `node` command and the absolute path to `mcp-server/index.mjs`. Enable/trust it from the connector menu in WorkBuddy after restarting the app. To inspect it manually:

```bash
npx @modelcontextprotocol/inspector --cli \
  node mcp-server/index.mjs \
  --method tools/list
```

## Data import

Two paths bring in new bottles without touching source code:

- `scripts/import-wines.mjs` reads a CSV (header row, one wine per line),
  validates each row and regenerates `data/imported-wines.mjs`. Rows that fail
  validation are reported and dropped rather than written half-formed; an unknown
  `type` is rejected, which is how the importer was tested (5 rows in, 4 kept).
- `/data-sources` documents, field by field, where the catalogue comes from, what
  is curated, what is live and what is derived. It exists so a reader can tell
  editorial judgement from vendor data.

`lib/local-data.js` concatenates the curated set with the imported one, so
imported bottles are searchable, linkable and scored like any other wine.

## Monitoring

- `lib/monitor.js` emits one structured JSON line per event, with emails, tokens
  and secrets redacted before they are written.
- `components/VitalsReporter.js` posts Web Vitals to `/api/monitor`, which is rate
  limited. Set `MONITOR_WEBHOOK_URL` to forward events anywhere; without it they
  stay in the server log.
- `app/error.js` reports render failures through the same path, so a broken page
  leaves a trace with a request id instead of a blank screen.

### Error tracking

A log line answers "did something just fail"; it does not answer "which failure
keeps happening, since when, and did it start with this release". The second
question is the one that gets an incident closed, so failures are also written to
a grouped table:

- `error_groups` — one row per distinct failure, with `hits`, `first_seen`,
  `last_seen`, path, release and the head of the stack. RLS is on and there are
  **no grants** for `anon` or `authenticated`; writes go through
  `error_record()`, reads through `errors_recent()`, both `SECURITY DEFINER` and
  both requiring the studio secret.
- `lib/error-store.js` fingerprints a failure on its name plus a normalised
  message. Ids, uuids, hex addresses, query strings and quoted values are stripped
  before hashing, so one bug reported by fifty readers is one row with a count of
  fifty. Getting this wrong is what makes error dashboards unreadable.
- `/studio/errors` lists the groups newest-first with a token; `/api/errors` serves
  the same payload and answers `401` without the token, `503` when no secret is
  configured. Rows older than 90 days are pruned on write.
- The release stamped on each row comes from `lib/version.js`, so "did it start
  with this deploy" is answerable without cross-referencing commit dates.

One honest limit: only failures that reach the error boundary are captured — an
uncaught exception inside a server route never gets here. What the log cannot do
is give back data that was lost with the failure; that is the job of the backup
command below.

## Backups, restore and restore drills

The database holds every account, cellar, tasting note, article and membership
row, and until 1.0.0-rc.2 nothing could put it back. There are now four commands
and one generated file, all of them exercised against the live database before
this line was written.

```bash
npm run db:backup                 # dump → var/backups/*.json.gz + .sha256
npm run db:restore -- <dump>      # dry run: reports what would change
npm run db:restore -- <dump> --apply --yes
npm run db:drill                  # restore for real, verify, roll back
npm run db:runs                   # the audit trail
npm run db:schema                 # regenerate db/schema.sql from the catalog
npm run db:schema -- --verify      # replay that SQL into a throwaway schema
```

A dump is one gzipped JSON object: every row of fourteen tables, a per-table
`counts` block, a per-table `checksums` block, a release stamp and the time it was
taken. A `.sha256` sidecar in standard `shasum` format sits next to it, so the file
can be verified by `shasum -c` without any of this code.

What makes the restore path trustworthy is that the database verifies itself
rather than reporting success. Restoring:

1. deletes rows child-first, so no foreign key is ever pointing at a row being removed;
2. re-inserts with `OVERRIDING SYSTEM VALUE`, because the ids are `GENERATED ALWAYS`
   and a dump that loses its primary keys is not a restore;
3. resets every identity sequence above the restored maximum, or the next organic
   insert collides with a replayed id;
4. recomputes the md5 of every table over the canonical jsonb text of its rows and
   compares it with the dump — a mismatch raises, and the whole restore rolls back
   inside its exception block.

`db:drill` is the same code path with the last step replaced by a deliberate
`raise`: it takes a live dump, wipes all fifteen tables, replays them, compares
all fifteen checksums, and then throws the subtransaction away. Measured on this
database: **88 rows across 15 tables, checksums matched, 14 ms, rolled back.** The
only thing that survives is an audit row, so the drill is safe on a schedule.

`db:runs` is that audit trail: every dump, restore and drill with its row count,
byte size and outcome. It currently holds nine rows, including a failed drill that
was caught before it could run unattended — the sequence reset assumed every table
had an `id` column, and `article_editors` and `app_secrets` do not. That failure is
the argument for having a drill at all.

`db/schema.sql` is the other half of disaster recovery, because a dump restores
rows but cannot rebuild a table, a policy or a function. It is generated from the
live catalog — 16 tables, every constraint, index, RLS flag, policy, table grant
and 31 function bodies, each with its `REVOKE`/`GRANT` — and `db:schema --verify`
replays it into a scratch schema and counts what comes back before dropping it
(16 tables, 31 functions, clean). `db/README.md` documents what it does not capture.

Honest limits, because a backup you have not thought about is worse than none:

- **Nothing runs on a schedule yet.** The commands are correct; running them nightly
  and copying the file off this machine is an operator decision, and until it is
  made the realistic recovery point is "the last time someone typed `db:backup`".
- **No point-in-time recovery.** The platform gives no WAL access, so the recovery
  granularity is one dump, not one second.
- **`app_secrets` is excluded by default** (`--with-secrets` to include it): those
  values live in the environment too, and a dump pasted into a support thread
  should not hand over the Stripe webhook secret. A rebuild re-seeds them.
- **Restoring rewrites every table.** It locks them for the duration and it is not
  an incremental merge — a restore is "make it look like this file". On a database
  this size that is milliseconds; on a big one it is downtime.
- **The dump travels over the same RPC surface as the site.** Today it is 13.9 kB;
  at tens of megabytes that stops being the right pipe and a `pg_dump` from a host
  with a direct connection would be.

## Getting started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

```bash
npm run build     # production build
npm run start     # serve the production build
npm run lint      # ESLint
npm run test:unit # node:test - 111 tests
npm run test:e2e  # Playwright - 104 tests
npm test          # both suites
npm run mcp       # stdio MCP server
npm run db:backup # dump the database (needs RSI_ADMIN_SECRET)
npm run db:drill  # prove the restore path, then roll it back
```

The production build must be restarted after a rebuild: an old server keeps
serving the previous `.next` output, so kill the process by PID rather than
starting a second one on the same port (the second one exits with
`EADDRINUSE` and the tests silently hit the old build).

## Environment variables

Every variable, what it enables and what happens without it. `.env.example`
carries the same list with comments.

| Variable | Needed for | Without it |
|---|---|---|
| `WINEAPI_KEY` | Live wine data | Curated local dataset is used |
| `PUBLIC_SITE_URL` / `NEXT_PUBLIC_SITE_URL` | Links inside emails and Stripe redirects | localhost URLs |
| `STRIPE_SECRET_KEY` | Checkout session creation | `/api/billing/checkout` → 503 |
| `STRIPE_WEBHOOK_SECRET` | Webhook signature check | `/api/billing/webhook` → 503 |
| `STRIPE_PRICE_MEMBER`, `STRIPE_PRICE_PROFESSIONAL` | Recurring price ids | No price shown on `/membership` |
| `BILLING_DB_SECRET` | Lets the webhook write membership | Webhook cannot apply an event |
| `RESEND_API_KEY`, `EMAIL_FROM` | Confirmation and unsubscribe mail | `/api/subscribe` stores the address, sends nothing |
| `MONITOR_WEBHOOK_URL` | Forwarding logs and Web Vitals | Events stay in the server log |
| `UPSTASH_REDIS_REST_URL`, `..._TOKEN` | Shared rate-limit counters | Per-process counting |
| `NEXT_PUBLIC_OPERATOR_NAME`, `_ADDRESS`, `_EMAIL`, `_JURISDICTION` | Legal entity on the policy pages | Bracketed placeholders and a warning banner |
| `RSI_ADMIN_SECRET` | RSI functions, the error log and `/studio/errors` | `/api/rsi/*` and `/api/errors` → 503, nothing can be written or read |
| `RSI_ADMIN_TOKEN` | Token typed in `/studio/rsi` | Falls back to `RSI_ADMIN_SECRET` |
| `RSI_MAX_CALLS`, `RSI_MAX_DURATION_MS` | Per-generation budget | 180 calls / 35 minutes |
| `APP_RELEASE` | Overrides the release stamped on error rows | `lib/version.js` value |
| `RSI_SANDBOX_DIR`, `RSI_SANDBOX_KEEP` | Sandbox location and retention | `var/rsi/sandbox`, keep 20 |
| `RSI_OFFLINE` | Skip the genome lookup | Unit tests set it |
| `OLLAMA_BASE_URL`, `OLLAMA_MODEL` | Local model endpoint and name | `127.0.0.1:11434`, `qwen3.5:latest` |
| `VINTAGE_EMAIL`, `VINTAGE_PASSWORD` | MCP personal tools | Public tools only |

`.env*` is git-ignored. Secrets never reach the client: everything that reads one
is server-only, and `lib/billing.js` is documented as never importable from a
client component.

## Quality gates

| Gate | Tool | What it covers |
|---|---|---|
| Lint | ESLint (next/core-web-vitals) | 0 errors, 0 warnings |
| Unit | `node:test` | 111 tests: search filtering/sorting, rate limiter (memory + Redis fallback), wine-name formatting, sommelier context, billing/email guards, RSI genome, gate, sampling and evaluation-set coverage, error fingerprinting, backup payload validation and sidecar format, schema-snapshot and script invariants, version parity, i18n key parity |
| E2E | Playwright | 104 tests in 11 files: navigation, search & URL state, wine detail, auth gates, a11y invariants, image containment, PWA, headers, APIs, moderation, RSI, hardening, error-log access |
| CI | GitHub Actions | lint → unit → build, then E2E against the production build |

Playwright reuses your installed Chrome locally (`channel: "chrome"`) and falls back
to the bundled Chromium on CI, so no browser download is needed for day-to-day work.
Run everything the way CI does:

```bash
npm run build && npm run start &   # or let Playwright start it
npx playwright test
```

Three guard tests are worth knowing about: `layout.spec.js` fails if a `next/image`
`fill` image escapes its container (a missing `position: relative` silently makes an
image cover the viewport), `a11y.spec.js` fails on a page with more than one `h1`,
an unlabelled control, or an image without an `alt` attribute, and
`hardening.spec.js` fails if staff routes become crawlable, the home page hotlinks
an image, or switching to Chinese leaves the headline in English.

The E2E suite adapts to configuration instead of asserting a bare status: the RSI
endpoints must answer 401 or 503 when the secret is missing, rather than
specifically 503, because a developer with `.env.local` populated would otherwise
fail their own build.

## Performance, SEO and safety

- Security headers from `next.config.mjs`: CSP, `X-Content-Type-Options`,
  `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy`, HSTS; `x-powered-by` off
- The service worker is served with `no-cache` and `Service-Worker-Allowed: /`,
  uses cache version `vs-v2`, only caches same-origin 200 responses, gives
  navigations an 8-second budget and never registers on localhost (where it would
  serve stale pages to a developer). `/offline` has a "Try again" button
- Public APIs are rate limited (`lib/rate-limit.js`): 120/min search,
  90/min suggestions, 20/min sommelier. Counters live in the process by default;
  set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` to share them across
  instances (REST pipeline: `INCR` / `PEXPIRE NX` / `PTTL`). A broken shared store
  degrades to per-process counting, never to a blanket failure
- `app/sitemap.js` and `app/robots.js` cover pages, wines, regions, vintages and
  articles; staff and session routes (`/studio`, `/studio/rsi`, `/account`,
  `/saved`, `/notes`, `/login`, `/register`, `/forgot-password`, `/offline`) are
  `Disallow`ed and also answer `X-Robots-Tag: noindex` so a shared link cannot get
  indexed
- `/feed.xml` serves an RSS 2.0 feed; article pages emit `Article` JSON-LD, wine pages
  emit `Product` JSON-LD
- `error.js`, `not-found.js` and per-route skeletons keep failures readable
- Wine imagery is committed under `public/images/wines/` (8 files, 1.8 MB, credits
  in that folder), so first paint has no third-party image dependency. One original
  source had started returning 404 — the wine-glass image on the live site was
  broken for that reason, not because of a code fault
- The cookie banner stores the choice in `localStorage`; a consent prompt that
  reappears after being accepted is a bug, not a reminder

## Internationalisation

`next-intl` reads the `NEXT_LOCALE` cookie and falls back to English. The message
catalogue in `i18n/messages/` ships six locales with an identical 90-key set —
`tests/unit/i18n.test.mjs` fails the build if a locale drifts, drops a `{date}`
placeholder or leaves a value empty.

Navigation, the home page, the footer, the search form and the subscribe form are
fully translated. Long-form editorial content (article bodies, tasting notes, wine
names) stays in the original English, and the language menu says so rather than
implying a complete translation.

## Legal pages

`/terms`, `/privacy` and `/cookies` render from `lib/legal.js`, and the copy
changes with what the deployment actually does: prices appear only when Stripe is
configured, mail promises only when an email provider is configured. Operator
identity comes from `NEXT_PUBLIC_OPERATOR_NAME`, `_ADDRESS`, `_EMAIL` and
`_JURISDICTION`; while any of those is unset the page renders a bracketed
placeholder and a warning banner, so a missing legal entity cannot ship quietly.

The pages cover data controller and retention, GDPR rights, the 18+ and
alcohol-responsibility statement, submission rules for the studio, liability,
refunds and cancellation, governing law and how terms change. They are written
for a UK/EU-style consumer site; the jurisdiction variable sets the governing law.

## Roadmap

Ordered by what actually blocks revenue first.

**Blocking revenue (needs operator action, no code left to write)**

1. Stripe keys and a Billing DB secret — then `/membership` starts showing
   prices and checkout works. Decide currency and VAT treatment at the same time;
   the catalogue is in GBP while the site is in six languages.
2. Resend key and sender address — then double opt-in completes and digests can
   actually go out.
3. Operator identity variables — otherwise the legal pages keep their warning
   banner, and those pages are the ones a payment processor reads.

**Should be fixed before growth**

4. Country-of-origin trading terms for WineAPI, or stay on the curated dataset.
5. Shared rate limiting in production (`UPSTASH_*`). One instance is fine; two
   make the limiter advisory.
6. Credential deletion. The SDK has no `deleteUser`, so "delete my account"
   removes data but not the login. Either raise it upstream or add a manual
   request flow with an SLA.
7. ~~Larger RSI evaluation set~~ — done in 1.0.0-rc.1: 41 cases, so a deep run can
   resolve the 3-point margin. What remains is evidence: the next deep run on the
   larger set, and possibly a stronger judge model if the local one stays noisy.
8. ~~Database backup and restore~~ — done in 1.0.0-rc.2: dump, restore, a
   self-rolling-back drill, an audit trail and a generated schema snapshot. What
   remains is not code: run `db:backup` and `db:drill` nightly from somewhere other
   than the machine the site runs on, and keep the dumps off that disk.

**Nice to have**

9. Member-visible extras that are easy to justify paying for: cellar export as
   PDF, one-click wine list generation, vintage comparison charts.
10. Translating long-form editorial content, not just the chrome.
11. Publishing the MCP server as a standalone package; it is the cheapest
    acquisition channel the project has.

## Project structure

```
app/
  page.js                  Home
  search/                  Search with filters
  wines/                   Review index and [id] detail
  vintages/                Vintage chart, [year] and Bordeaux guide
  regions/                 Region index and [slug] detail
  membership/ login/ register/ forgot-password/ account/
  saved/ notes/ studio/    Cellar, tasting diary, editorial CMS
  studio/rsi/              Self-improvement panel
  studio/errors/           Grouped failure log
  sommelier/               Local-model wine assistant
  articles/[slug]/         Published article detail
  newsletter/              Confirm and unsubscribe pages
  data-sources/            Provenance of every catalogue field
  privacy/ cookies/ terms/ Legal pages linked from the footer
  offline/                 Service-worker offline fallback
  feed.xml/                RSS 2.0 route
  manifest.js              Web app manifest
  robots.js sitemap.js     Crawler rules and sitemap
  api/search/              Search endpoint
  api/suggest/             Type-ahead suggestions
  api/sommelier/           Streaming Ollama proxy
  api/billing/             Checkout session + signed webhook
  api/account/export/      JSON export of the account's own data
  api/subscribe/           Double opt-in subscription
  api/monitor/             Web Vitals and error sink
  api/rsi/                 status, run, rollback, version, preview, feedback
  api/errors/              Staff-only read of the grouped error log
components/                Header, footer, auth, cellar, notes, studio, sommelier, RSI panel
hooks/useProfile.js        Membership tier + profile state
mcp-server/index.mjs       stdio MCP server exposing the site's data and tools
scripts/import-wines.mjs   CSV → data/imported-wines.mjs
scripts/db-backup.mjs      Dump → var/backups/*.json.gz + sha256
scripts/db-restore.mjs     Verified restore, dry run by default
scripts/db-drill.mjs       Restore for real, verify, roll back
scripts/db-runs.mjs        The backup audit trail
scripts/db-schema.mjs      Regenerate or --check/--verify db/schema.sql
db/schema.sql              Schema generated from the live catalog
db/migrations/             Applied DDL, as history
data/imported-wines.mjs    Imported bottles (empty by default)
public/images/wines/       Local imagery and credits
lib/
  cloud.js                 WorkBuddy Cloud SDK client
  user-data.js             Cellar, notes, articles, subscriptions, membership
  billing.js               Stripe REST client, plans, HMAC verification
  email.js                 Resend client
  monitor.js               Structured logging with redaction
  ollama.js                Local Ollama chat client (stream + one-shot)
  sommelier.js             Shared sommelier prompt and context builder
  rsi/genome.js            Safety core, policy, canonical hash, validators
  rsi/loop.js              Baseline → recall → mutate → evaluate → gate → store
  rsi/scoring.js           Deterministic checks + LLM judge, hard failures
  rsi/sandbox.js           Budgeted run directory, trace, cleanup
  rsi/store.js             Database access through SECURITY DEFINER functions
  rsi/seed.js              Generation 1 genome and the 12 evaluation cases
  auth-error.js            Auth error message mapping
  wine-api.js              Live API client + local fallback
  local-data.js            Curated wines, regions, grapes, vintages, articles
  locale.js                Locale cookie helper
  rate-limit.js            Fixed-window limiter, memory or Upstash
  display.js               Wine title formatting (no duplicated producer names)
  backup-format.js         Backup file contract: naming, validation, sidecars
  feed.js                  RSS / sitemap article source
  error-store.js           Failure fingerprinting and the grouped error table
  version.js               Release number, kept equal to package.json by a test
  legal.js                 Legal page copy
CHANGELOG.md               What each tagged release contains
tests/unit/                node:test suites
tests/e2e/                 Playwright suites
i18n/messages/             Translations
app/member.css             Styles for the member area
var/rsi/sandbox/           Local RSI run traces (git-ignored)
```

## Notes

Tasting notes in the bundled fallback dataset are written by the Vintage Searcher editorial panel for demonstration and are not quotations from published critics. The site is independent of JancisRobinson.com; only the layout idiom is borrowed, and the palette (a wine-red accent) is deliberately different from theirs.
