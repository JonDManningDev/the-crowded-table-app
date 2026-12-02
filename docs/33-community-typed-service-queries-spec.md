# Typed community service queries — accepted 2026-12-02

Convert 28 selected community service functions to the installed Kysely 0.29.8 builders, expression functions and PostgreSQL JSON helpers. Eliminate handwritten SQL in these functions. Keep policies responsible for their fact gathering and service result audiences inline with their consuming queries. Preserve the established HTTP contract, database types, authorization, projections, statement counts, lock ordering, audit events, no-op behavior, timestamps and cursor/error precedence.

## Checkpoint 1 — straightforward queries (15)

- Typed inserts: `createCommunityAccount`, `createCommunityEntryRequest`, `grantCommunityStaffAssignment`, and `createCommunity` (including its database context-setting expression).
- Typed updates: `setStandingAndRestriction`, `setStaffStatus`, `setCommunityArchiveStatus`.
- Typed deletes with returning: `clearCommunityEntryRequests`, `deleteCommunityEntryRequest`.
- Typed root locks: `lockCommunityLifecycleRoot`, `authorizeConfigurationWrite`.
- Typed locked read and mutation: `setParticipantPermission`.
- Typed configuration updates with null-safe change detection: `configurationDetails`, `configurationSettings`.
- Typed copy delete/select/upsert with the existing conflict and no-op behavior: `configurationCopy`.

## Checkpoint 2 — complex queries and projections (13)

- JSON helpers and case expressions: `readCommunityLanding`, `getPublicCommunityDirectory`, `readMemberDirectory`, `readOwnCommunityEntryRequest`.
- Correlated predicates and pagination: `reviewAccount`, `staffCandidates`, `pendingRequests`.
- Configuration reads: `readConfigurationDetails`, `readConfigurationSettings`, `readConfigurationCopy` (lateral empty-page behavior).
- Statement-time profile/preferences writes and reads: `ownCommunityProfile`, `ownCommunityPreferences`.
- Typed lateral profile read: `readProfile` (same snapshot and blocked response semantics).

## Verification and delivery

Use the separately committed, verified staff follow-ups as baseline. Each checkpoint must pass focused affected HTTP and local integration suites, server typechecking, the complete independent and local verification gates, and a scoped diff review. Compare query structure, parameters, projections, predicates and statement counts against baseline. Adapt existing SQL-sensitive assertions for builder quoting or binding while preserving their purpose; retain the reviewed HTTP fixture. Record the actual evidence in document 12 and commit each checkpoint independently. Preserve unrelated working-tree edits.

Exclude `readAccountRecord`, `listAccountRecords`, `accountHistory` and `myCommunityRelationships`. No changes to schema, grants, migrations, product authorization, dependencies, HTTP interfaces or hosted deployment are included.
