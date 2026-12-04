# Windows verification

For Windows command, Docker, Supabase, sandbox, Vitest or Vite failures, use [environment recovery](../operations/development.md#windows-and-environment-recovery) for the symptom, safe prerequisites and unchanged rerun. Follow [verification gates](../operations/verification.md#select-and-execute-gates) for owning-suite-first order and the applicable complete checks, and [local database setup](../operations/database.md#local-setup) for the existing loopback stack.

Keep environmental failures distinct from application failures. Do not change execution policy, reset data, expose credentials, rotate existing local credentials or redirect fixtures to hosted data to make a test pass. Record sanitized failure, authorized rerun and actual outcome; unavailable required checks block completion.
