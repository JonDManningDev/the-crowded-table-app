# Database operations

Read when starting a local stack, changing schema, regenerating query types, connecting the API to the hosted development database, or proposing a migration. Versioned [migrations](../../supabase/migrations), [local configuration](../../supabase/config.toml), [scripts](../../server/scripts) and [preflight SQL](../../supabase/preflight) are authoritative. See [status](../status.md) for evidence and migration heads; do not infer live state from a dated verification record.

## Local setup

With Docker running, from the checkout root:

```powershell
npx --yes supabase start
npx --yes supabase migration up --local
npm run setup:local -w server
```

Run [setup](../../server/scripts/setup-local.mjs) to initialize a fresh, migrated local stack; it uses only loopback `/postgres`, verifies the role and creates a password only when the role is not configured and no existing server credential file exists. For an already configured stack supply its existing ignored environment files, without regenerating credentials; the script only fills missing initial configuration. Do not create server/.env.local by copying the example before fresh-stack setup. Match API/database ports and issuer to actual CLI status; use CT_LOCAL_API_PORT and CT_LOCAL_DB_PORT for forwarded loopback setup/test endpoints. Status output is sensitive. Local TOML enables email/password, mandatory confirmation, password minimum 12, no anonymous Auth users, and captures local email; it is not a hosted dashboard export.

`npx --yes supabase db reset --local` deletes and rebuilds this project's **disposable local data**; use only when the target is confirmed disposable and destruction separately authorized. Do not reset to fix verification, authentication, or migration history. Local fixture suites self-manage their own records; run sequentially, not concurrently against the same stack. See [development](development.md) for starting app processes and environment recovery.

## Schema change and readiness

1. Establish the accepted change, data-preservation and runtime-role requirements; review [persistence](../architecture/persistence.md) and [authorization/audit](../architecture/authorization-and-audit.md). Create forward, timestamp-ordered migrations; never edit already deployed migrations as a repair. Do not replace Supabase-owned Auth tables or expose `app_private`.
2. Inspect dependency/grant/catalog changes and preflight data; validate clean replay and populated upgrade in isolated disposable databases, not on needed local/hosted data. Preserve attribution, existing audit/history, Auth rows and retained archive fences. See [verification](verification.md#database-and-runtime-evidence) for exact entry points and baseline safeguards.
3. Apply pending migrations to the intended local stack with `npx --yes supabase migration up --local`; regenerate checked-in query types with `npm run regen:types` and check `npm run verify:types`. [Codegen](../../server/scripts/database-codegen.mjs) uses the local CLI stack rather than the runtime `DATABASE_URL`, generates the public/private schema into `server/src/database.types.ts` and fails closed on changed generated/identity-column inventory; review override semantics and compiler assertions. Do not hand-maintain generated inventories. Review the expected schema/role deltas before explicitly updating reviewed fixtures.
4. Verify API startup/readiness against the current schema and restricted runtime role; readiness is not a migration mechanism. Run both applicable automated gates and focused replay/upgrade checks. Record actual environment, versions, outcomes, residual findings and limits in [status](../status.md) or issue evidence. A local pass does not authorize pushing to hosted.

## Hosted development connection

The selected testing project is `fsnipgsrlclbnfepcbvz`, not an arbitrary visible project. Both frontend and API run locally. Reuse the existing ignored configuration documented in [development](development.md#configuration-and-secrets). The API connects as `ct_api` to the Supabase session pooler on port 5432 with `sslmode=verify-full` and the trusted CA (`supabase/.temp/hosted-ca.crt`, ignored); browser Auth uses the same testing project. Do not bypass certificate verification, elevate runtime role, or expose private credentials to the client.

The [one-time initializer](../../server/scripts/setup-hosted-db.mjs) is **historical for the initial cutover**, not a current fresh-hosted bootstrap. It requires `CT_SUPABASE_CLI` pointing to the installed executable, explicit `--allow-hosted-testing`, fixed project, a reviewed migration head of `20261103001700`, restricted login role without superuser/BYPASSRLS, and expected CA fingerprint; refuses an existing server environment. The recorded hosted migration head has advanced beyond this pin. Do not rerun it, bypass its ledger/fingerprint guards, or implicitly rotate working credentials. New provisioning or a partially interrupted setup needs a separately reviewed procedure after checking the existing role, files and current ledger. No new provisioning is authorized by this document.

## Linked CLI authorization failure

For HTTP 403/`DbConfigLoginRoleStatusError` at `Initialising login role`, first check the Windows-user-global CLI credential and access to the exact project; work and personal accounts may differ despite successful project-list calls. `supabase projects list` can confirm intended project visibility without reading credential values. Check presence (not values) of `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, `SUPABASE_PROFILE` at process/user/machine scope. Environment token can override the saved login. Compare user terminal vs agent context/account and CLI version; record sanitized command/endpoint/error and override presence. If needed, explicitly reuse a known correct existing token via `supabase login --token` in a secure local terminal; do not repeatedly generate browser-login tokens. This can affect other checkouts for that Windows user, so do not silently replace it. See [token scope guidance](https://supabase.com/docs/guides/platform/personal-access-tokens). Do not relink to a different project, reset data, repair migration history, broaden RLS, or change app Auth to address CLI authorization. If identity/scopes remain unresolved, stop the deployment preflight; investigate dashboard or CLI support with sanitized evidence.

## Authorized hosted migration

A development database migration requires separate authorization and matching source. Production release has additional [conditions](auth-and-deployment.md#application-hosting-and-production-readiness). For a separately approved hosted development migration:

1. Confirm selected project/reference, CLI identity, intended ledger and migration order. Capture current reviewed schema, runtime role and original data/integrity (including audit and Auth) appropriate to the migration; preserve historical immutable baselines separately. Inspect migration-specific [preflight SQL](../../supabase/preflight). Do not display keys or raw sensitive SQL output.
2. Run `npx --yes supabase migration list --linked` and `npx --yes supabase db push --linked --dry-run`; compare exact pending migration set and abort if unexpected differences, seeds, roles, or unrelated updates. Do not continue on a 403/preflight failure. Verify migration impacts locally before any push.
3. Apply only explicitly approved forward migrations to that linked project via the reviewed CLI invocation (`npx --yes supabase db push --linked --skip-vault` where supported; do not push seeds/roles or change Vault/Auth settings as an incidental side effect). Never drop populated account/tenant tables to roll back. For irreversible risks, require preservation/repair plan and authorization before modifying data.
4. Recheck local/hosted ledger parity and empty linked dry run. Prove schema/readiness/runtime manifest, retained safeguards, data and audit preservation, SQL lint and authorized API/browser smoke as applicable to the change. Separate actual hosted verification from local-only evidence. Data API remains enabled with zero external application grants for explicit access-boundary verification; do not broaden grants or expose a private schema. Fixture runs need separate opt-in and reviewed baselines; see [hosted verification](verification.md#hosted-verification). Record scope, exact versions, evidence and residual findings in status.

Before scale-sensitive release or expanded query families, review actual execution plans at representative tenant/profile cardinalities. Advisor findings are evidence to interpret, not automatic remediation requirements. `auth_rls_initplan` and multiple permissive-policy warnings need measured performance review; alternative legitimate scopes intentionally combine with OR, and independent restrictive archive fences remain. Do not consolidate to AND or relax authorization merely to silence findings.
