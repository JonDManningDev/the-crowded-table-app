# Reviewed verification inputs

The audit category migration `20261130000100` intentionally retires the category relation, its read/insert policies, immutable-category trigger and the two corresponding function dependencies. The runtime manifest adds only SELECT/INSERT on the embedded categories column; the HTTP baseline adds only the two new enum values to history query and response categories. The reviewed catalog was edited for these exact changes and matched the local database. Permanent event immutability, the seven archive fences and all other catalog/HTTP fixtures remain covered.

The catalog now includes the reviewed policy-only migration `20261116000100`:
15 permissive runtime read policies (including the unchanged standing reference),
seven retained restrictive archive policies, and operation-specific mutation
policies in place of all seven mixed policies. Root lock visibility is selector
free, with a false lock-only write check and the original command write check;
identity grants/invariants remain unchanged. Only policies, dependencies and migration metadata changed;
functions, triggers, defaults, schema permissions and the runtime manifest match
the prior catalog. The earlier checkpoint history below remains preserved.

`http-contract.json` remains the reviewed Fastify HTTP baseline. The account blocking revision changes only the two exact-profile responses, the two ordinary list projections and the block request body.

The user-authorized activation-request queue route rename (2026-11-18) changes only GET/HEAD `/api/communities/:tenantId/requests` to `/api/communities/:tenantId/activation-requests`, their schema references/key and canonical ordering. The 41-operation/28-HEAD counts, registration metadata and all schema bodies are preserved; the baseline is edited for this explicit contract change, not regenerated.

The authorized #33 route checkpoint replaces the old `POST /api/communities/:tenantId/commands` registration with `/api/communities/:tenantId/staff/commands` and removes the two GET/HEAD review and activation-request queue registrations. The new closed request union contains 13 kinds, and the success contract describes distinct lifecycle, entry-request page and review responses; the handler selects a serializer by command kind. The review allows only standing and revision. A structural comparison against `5cb0908` confirms all unrelated schemas, registration metadata, common status/error contracts and the lifecycle and queue response bodies are identical. The scoped fixture has 43 explicit registrations and 26 automatic HEADs.

The authorized #34 route checkpoint moves six staff and participant record operations to the staff command endpoint (19 closed kinds in total), retires five GET registrations and their HEADs plus one PATCH registration, and adds GET/HEAD `/api/communities/:tenantId/accounts/me/permissions`. All original success shapes, field bounds and page inputs are preserved in the respective command branches; exact participant reads and updates intentionally share one result schema. The own read retains the original participant projection with tenant-only params. The scoped fixture has 38 explicit registrations and 22 automatic HEADs. All unrelated schemas and the former 13 command branches remain identical to `66bec5b`.

`policy-catalog.json` recorded the reviewed local PostgreSQL catalog before the trusted-read follow-up, through migration `20261114000100`, which removed the retired peer preference lock policy and its dependency entry. The original fixture moved byte-for-byte from the policy migration record through `20261110000800`. Migration `20261111000100` added the two-UUID setup function and its `ct_api` EXECUTE grant. Migration `20261112000100` replaces those reviewed catalog entries with the three-UUID `app_private.begin_actor_context(uuid,uuid,uuid)` definition, signature and matching grant. The volatile security invoker sets actor and operation, calls the retained `lock_eligible_actor()` Auth definer, then sets the initial tenant for eligible transactions. Local catalog regression, the hosted harness and the hosted checkpoint compare against the catalog for their checked-out source revision. The completed November 10 hosted verification used the earlier catalog through `20261110000800`.

`hosted-policy-baseline/before-{catalog,data,integrity}.json` are the original reviewed pre-migration inputs for the selected hosted development project. Data contains table counts/checksums, not row contents. The hosted harness and checkpoint use data/integrity to prove preservation. The before checkpoint refuses to overwrite the existing baseline files. Do not replace them to accept drift; any future hosted fixture run needs separate authorization and a current reviewed baseline.

`node supabase/tests/policy-catalog.mjs` exports a local review candidate to ignored `server/test-results/policy/local-catalog.json`; it does not overwrite this fixture. Review intended catalog changes before explicitly updating the checked-in input. Hosted verification/checkpoint output goes to ignored `server/test-results/hosted-policy/`. Neither output directory is a baseline source.
