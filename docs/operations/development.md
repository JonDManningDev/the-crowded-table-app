# Development

Use this runbook when installing or starting the application, switching development targets, or recovering an environment failure. Run commands from the checkout root. The root [package scripts](../../package.json), [client scripts](../../client/package.json), [server scripts](../../server/package.json) and [CI workflow](../../.github/workflows/verify.yml) are the executable authority; do not maintain a second inventory of their internals here.

## Choose the target before starting

| Target | Auth and database | API terminal | Client terminal |
| --- | --- | --- | --- |
| Independent local development and fixtures | This project's Docker Supabase stack | `npm run dev:api:local` | `npm run dev:local` |
| Hosted development database | Selected testing project `fsnipgsrlclbnfepcbvz`; both app processes still local | `npm run dev:api` | `npm run dev` |

Neither is a production deployment. See [status](../status.md) for verified source/database/environment compatibility. Do not treat a successful local build as evidence of hosted compatibility. Do not run local fixture suites against hosted data.

## Install and configure

1. Install Git, Node.js 22.22.2 (CI version) or a compatible newer LTS meeting the server's engine requirement, npm, Docker for local Supabase, and Supabase CLI. Run `npm ci` using the one root lockfile. On Windows use `npm.cmd`/`npx.cmd` if PowerShell blocks the script shims.
2. For local development, follow [database setup](database.md#local-setup). For hosted development, follow [the existing hosted connection procedure](database.md#hosted-development-connection) and [Auth configuration](auth-and-deployment.md#redirects-and-browser-auth). Setup/migrations are distinct from starting the app; never rotate an existing credential merely to start it.
3. Start the matching commands in separate terminals. The API defaults to `127.0.0.1:3001`; the client uses `http://localhost:5173` and forwards `/api` to that API. The [Vite config](../../client/vite.config.ts) enforces target and strict port. Keep the API and Auth frontend origin aligned; an alternate port needs corresponding configuration and allowed redirects, not an accidental port fallback.
4. Check `/health/live` and `/health/ready` at the API; liveness does not require the database, readiness does. Open the client at the exact configured origin. Stop if readiness fails; diagnose the schema, role, configuration and environment rather than weakening the check.

## Configuration and secrets

| Target | Server ignored environment | Browser ignored environment |
| --- | --- | --- |
| Local | `server/.env.local` | `client/.env.local-api.local` |
| Hosted database | `server/.env.hosted-db.local` | `client/.env.hosted-db.local` |

Use the checked-in [server example](../../server/.env.example) and [client example](../../client/.env.example) for names/placeholders. The API needs `DATABASE_URL` for the restricted `ct_api` role, matching `SUPABASE_URL` and public `SUPABASE_PUBLISHABLE_KEY`, and `DIRECTORY_CURSOR_KEY` (32 random bytes as 64 hex characters). `SUPABASE_JWT_ISSUER` defaults to the Auth URL plus `/auth/v1`; explicitly reconcile it for forwarded local ports. Preserve the cursor key across restarts and replicas (rotation invalidates cursors). `HOST` and `PORT` override listener defaults; the client proxy still needs to reach it.

The browser needs only `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. Vite variables are public. Never copy a database credential, cursor key, service-role key, SMTP credential or CLI token to Vite, source, logs or chat. Separate projects/credentials/data when introducing staging/production. Do not use `postgres` or `service_role` for normal application service traffic.

## Windows and environment recovery

| Symptom | Response |
| --- | --- |
| PowerShell execution policy blocks npm/npx script | Invoke `npm.cmd` or `npx.cmd`; leave policy unchanged. |
| Docker unavailable/access denied | Check Docker (`docker info --format '{{.ServerVersion}}'`) and stack readiness; if sandbox denial, rerun unchanged with authorized local access. |
| Supabase status fails, times out or reports invalid endpoints | Use the shared [local-stack helper](../../supabase/tests/local-stack.mjs) sanitized diagnosis; recover Docker/stack first. Inspect `npx.cmd --yes supabase status` in a local terminal only; raw status can contain credentials. |
| Vitest generated temporary module/file `ENOENT` in sandbox | Rerun unchanged outside sandbox with authorized local access. |
| Browser cannot reach sandboxed Vite | Retry outside sandbox on an unused port with matching target/redirect configuration; do not click real Auth actions in a fixture verification browser. |
| Assertion/source error persists in working environment | Investigate the actual failure, not the execution policy. |
| Hosted CLI 403 | Follow [credential diagnostics](database.md#linked-cli-authorization-failure), not application Auth or RLS changes. |

For local tests, compare local database and API endpoints to actual stack status (including forwarded ports). Keep loopback hosts, `/postgres`, local Auth issuer, existing password and cursor key. Use process-only overrides when appropriate; do not reset data, rerun credential setup or redirect fixture tests to hosted data to recover an environment failure. Record original command, sanitized failure, unchanged rerun and final outcome; an unavailable required check is not a pass. See [verification](verification.md) for gates.
