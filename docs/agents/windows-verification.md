# Windows verification

Run the focused relevant checks first, then the broader gates required by the implementation specification. Keep failures caused by the execution environment distinct from application failures.

When a test file is modified, run its owning test suite successfully before starting the complete verification gates.

From the repository root, run `npm.cmd run verify` for the database-independent CI gate and `npm.cmd run verify:local` for the complete local runtime/database gate. The latter requires the existing local stack; it does not start, reset, migrate or configure it. See [Verification](../../README.md#verification) for gate coverage and focused commands.

## Command and sandbox failures

| Symptom | Response |
| --- | --- |
| PowerShell blocks `npm.ps1` or `npx.ps1` | Use `npm.cmd` or `npx.cmd`; leave execution policy unchanged. |
| Docker access denied in the sandbox | Rerun the unchanged command outside the sandbox with authorized local access. |
| Docker or local Supabase unavailable | Check Docker and local stack readiness before diagnosing application code. |
| Vitest generated temporary-file/module `ENOENT` in the sandbox | Rerun the unchanged tests outside the sandbox. |
| Browser cannot reach a sandboxed Vite server | Retry the server outside the sandbox on an unused local port. |
| Assertions or source errors persist with the environment working | Diagnose the actual application or test failure. |

## Local database verification

- Follow the [local development setup](../../supabase/README.md#local-development). Use the existing local stack, current migrations and restricted runtime credential in `server/.env.local`.
- Check Docker using `docker info --format '{{.ServerVersion}}'` and local status using `npx.cmd --yes supabase status` in a local terminal. Status output can contain credentials; keep it out of logs and chat.
- Reconcile local database and API endpoints against status, including any forwarded ports. Fixture suites require loopback endpoints, the `/postgres` database and the local Auth issuer. Preserve the existing credentials and cursor key; never redirect fixtures to hosted data or reset the database to recover from a verification-environment failure.
- The shared local-stack helper reports sanitized diagnostics for CLI failure, timeout, Docker access, stopped stacks and invalid status. Retry after resolving the identified prerequisite.

Record the original command and sanitized failure, whether the unchanged rerun needed local access, and the final result. If a required check remains unavailable, report the blocker rather than treating the check as passed.
