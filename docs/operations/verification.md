# Verification

Read when changing code, schema, behavior, presentation, or deployment. Verification is evidence against the accepted product and architecture requirements, not a replacement for them. Record exact checked revision, environment, command, outcome, failures/recovery and unverified scope in [status](../status.md) or linked issue evidence. Do not turn unavailable checks into passes. [Development](development.md#windows-and-environment-recovery) owns Windows/environment recovery.

## Select and execute gates

1. Determine the requirements, touched seam and nearest denial/regression for the change. Agree focused tests and expected outcomes before implementation. Run the owning test suite successfully after editing a test file before broad gates. Review changes against repo standards and approved design; required failed/unavailable checks block completion unless explicitly adjudicated.
2. From the root run focused commands as applicable, then the required complete gates. The executable contract is in [root scripts](../../package.json), [client scripts](../../client/package.json), [server scripts](../../server/package.json), [CI workflow](../../.github/workflows/verify.yml). On Windows use `npm.cmd`/`npx.cmd` as needed.

| Command | Scope / prerequisite |
| --- | --- |
| `npm test -w client` | Client interaction, service and routing tests |
| `npm run test:http -w server` | HTTP injection, independent contract/startup/shared infrastructure tests; no database |
| `npm run test:standards -w server` | Feature/transport/fact loader conventions and production client access boundary |
| `npm test` | All three above |
| `npm run verify` | CI gate: lint/layout, all `npm test`, server TypeScript and client production build |
| `npm run verify:local` | Separate complete real local runtime/database gate: local integration, actual-role policy/catalog/types/external Data API, pgTAP and SQL lint (`public`, `app_private`, warning/error fatal) |
| `npm run test:local -w server` | Real local API integration, concurrency, attribution, audits and retries |
| `npm run test:community:local -w server`, `npm run test:retry:local -w server` | Focused local community and transaction-retry suites |
| `npm run verify:types`, `npm run regen:types` | Local generated type verification; regenerate only for intended schema change |
| `npm run verify:docs` | Local Markdown reference/tool checks; semantic reconciliation still requires review |

`verify:local` requires the existing configured loopback local Supabase stack, current migrations and restricted server credential in `server/.env.local`; see [setup](database.md#local-setup). It does not start/reset/migrate/configure the stack, and does not include the independent CI gate. Use both for complete automated local runtime delivery. Run fixture suites in sequence; they expect their own isolation and cleanup. No local verification command is a hosted deployment or Auth delivery test.

## Database and runtime evidence

For schema/access changes, verify clean replay and populated forward upgrade separately, using the [disposable upgrade test](../../supabase/tests/direct_data_api_upgrade.mjs) where applicable (`node supabase/tests/direct_data_api_upgrade.mjs` from root). Do not repurpose historical pre-cutover runners against current development/production data. Verify:

- API: real Auth sessions and HTTP through the runtime login; exact allowed actor/operation/row/field/context and enumeration contract; nearest denial and direct-bypass/alternate-surface denial. Test stale/missing/invalid identity inputs, page/cursor bounds, changed entitlement, blocked/hidden target outcomes, account ban with still-valid JWT, two tenants and operation-specific concurrency/retry behavior. Injection tests verify complete route registrations (including HEAD), command discriminator dispatch, validation, stable status/error/cache semantics, strict operation-specific serialization, empty/paginated outcomes and deliberate route removals, not database correctness. Client adapter tests cover methods, paths, inputs, session identity and responses through existing callers. Client-only visibility and mock data are not authorization.
- Database: exact least-privilege runtime manifest and reviewed catalog, no external application grants (REST/RPC/private schema, OpenAPI, GraphQL and applicable Realtime/publications), trusted attribution, protected Auth, immutable audit/storage integrity, constraints and retained archive RLS. Distinguish API policy and semantic audit completeness from database integrity safeguards; PostgreSQL does not independently guarantee all semantic audit events. Verify real role and actor-context lifetime through commit, rollback, exceptions, one-connection next-user reuse, rejected actor and serialization retry. Preserve data and historical audit rows during migrations, including on populated upgrade.
- Race tests: independent real database sessions, bounded arrival/wait gates and evidence of actual lock waits where relevant, both orders of permission/lifecycle/block/archive/write transitions, fresh facts after lock, retries/no partial effects and no duplicate audits. Verify bounded retry success/exhaustion and fresh authorization on each attempt (including revocation between attempts), and no retry of stale, business-denial or uncertain-commit outcomes. Settle operations before fixture cleanup; a sleep-only race does not establish concurrency. Read consistency checks preserve the documented snapshot boundary without expanding read locks. Use actual application service/HTTP contract rather than an obsolete RPC or test-only workflow.

Focused local entry points (run independently as relevant; included in the complete root gate unless noted):

| Command | Evidence |
| --- | --- |
| `node --test server/tests/policy-catalog-local.test.mjs` | Reviewed catalog comparison |
| `node --env-file=server/.env.local supabase/tests/direct_data_api.mjs` | Current local external Data API denial (filename retained) |
| `node --env-file=server/.env.local server/tests/hosted-policy-local.mjs` | Focused hosted-policy scenarios on loopback, not hosted |
| `node supabase/tests/access-client-audit.mjs` | Client access boundary |
| `npx --yes supabase test db --local` | pgTAP; rollback fixtures |
| `npx --yes supabase db lint --local --schema public,app_private --level warning --fail-on warning` | Fatal on SQL warnings/errors |
| `node supabase/tests/policy-catalog.mjs` | Export candidate metadata only, not a baseline replacement (separate review) |

## Reviewed verification inputs

The [fixture directory](../../server/tests/fixtures) contains `http-contract.json` (reviewed Fastify registration/transport baseline), `policy-catalog.json` (reviewed local PostgreSQL catalog), and `hosted-policy-baseline/before-{catalog,data,integrity}.json` (immutable pre-migration hosted testing inputs; data counts/checksums, not row contents). Compare against the fixture for the checked-out source revision. Preserve bytes, provenance and exact baseline guards. Never regenerate a fixture merely to clear an unexpected diff. Edit only explicitly authorized contract or catalog changes, retaining independent before/after comparison for all unaffected entries and schemas. Preserve migration-specific historical evidence in Git/issue history. Candidate catalog output `server/test-results/policy/local-catalog.json` and generated hosted reports in `server/test-results/hosted-policy/` are ignored outputs, not baseline sources.

## Hosted verification

Only after explicit authorization, pinned testing project/linkage/verified TLS, matching migrations and reviewed baseline. The opted-in [hosted harness](../../server/tests/hosted-api.mjs) runs `node --env-file=server/.env.hosted-db.local server/tests/hosted-api.mjs --allow-hosted-testing` with `CT_SUPABASE_CLI` pointing to installed CLI; it starts its own loopback HTTP listener against the hosted database and creates disposable synthetic Auth users/communities. [Read-only checkpoint script](../../server/scripts/hosted-policy-checkpoint.mjs) has `before`/`after` modes and requires `CT_SUPABASE_CLI`, linked project and `--allow-hosted-testing`; existing historical baseline refuses overwrite. Do not overwrite historical baselines to accept drift or blindly use them after legitimate data evolution. Future hosted fixture execution needs separately reviewed current baseline and explicit authorization covering all targeted cleanup. Verify exact original row counts/checksums/integrity and absence of each fixture Auth identity, including after uncertain cleanup outcomes; do not imply removal of normal Auth log events. Review real HTTP, actual-role and direct-surface denial, concurrency, catalog/readiness/SQL lint and relevant real browser smoke. No fixture redirect from local suites. See [database migration procedure](database.md#authorized-hosted-migration). Manual email/signup/recovery tests are separately scoped; [Auth release readiness](auth-and-deployment.md) specifies them.

## Presentation and browser evidence

For presentation or token changes, follow [UI guide](../design/ui.md) and [token rules](../design/design-tokens.md) with approved visual scope. Compare relevant routes, dialogs, responsive states (mobile/tablet/desktop), interactions, accessibility and long content; preserve existing computed appearance for structural/token extraction changes. Check keyboard/focus, zoom/text-spacing, layout/overflow and accessible names as applicable; do not claim platform or screen-reader coverage without testing. Inspect token undefined properties, cycles and unused aliases. Test installed-mode/real-device flows when delivering them. Clearly label fake/no-network browser fixtures and check URL and target before interacting; do not perform real signup/sign-out, mutations, emails or password changes when exercising a mock fixture. Separate approved live smoke from fixture reruns.

## Performance and active benchmark inputs

Measure a baseline as well as candidate against equivalent source, fixture cardinality, workload, schedules, connection limits, runtime settings and versions; retain hashes, migration heads and invocation evidence. Use isolated disposable databases/local Auth and restricted runtime role. Compare actual result/outcome/audit behavior first. Alternate paired order, capture warm/cold and representative concurrency/contended cases, all statuses/errors/timeouts/retries and raw latency distribution (p50/p95/p99 and repeat-level uncertainty); retain anomalous samples, report limitations. Measure ordinary uninstrumented timings separately from query/transaction diagnostics and monitor cleanup. Actual PostgreSQL function invocation profiling requires baseline/delta in the same transaction (`pg_stat_xact_user_functions`, transaction-local tracking with appropriate privileged setup); avoid changing shared runtime settings or conflating nested/function-internal operations with client SQL submissions. Restore settings and verify original fixtures unchanged. Modeled regional RTT or reduced submissions is not measured hosted latency.

The [tenant-setup benchmark plan](../research/tenant-setup-benchmark-plan.md) is an active pinned input consumed by [benchmark script](../../server/tests/tenant-setup-benchmark.mjs); preserve its exact bytes and location unless the consumer is deliberately updated with identical input. Other measurement entry points live in [server tests](../../server/tests): audit-latency, auth-optimization and secondary-auth profiling scripts are experiments, not standard release gates. Read each script's mode, pinned source/data provenance and safeguards before use; the old recorded timings and historical invocations are not results for this revision. Do not run against hosted unless a separately designed, authorized test environment and review gate establish safety.
