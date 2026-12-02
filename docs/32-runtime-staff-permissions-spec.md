# Compose runtime staff permissions

## Problem Statement

The community service and policies represent a staff assignment as a flat `Staff` intersection of role, status and thirteen Boolean permission flags. Permission comparisons and policy requirements consequently access permission values at the same level as assignment lifecycle facts. The existing `StaffPermissions` type already describes the complete set of grants, but the runtime object does not expose that group as a distinct value. Permission-change calculation also receives the entire assignment when it needs only the grants.

## Solution

Compose the internal `Staff` fact type from its role, status and a required `permissions` property containing `StaffPermissions`. Map the facts returned by existing staff fact loaders to this shape in TypeScript. Use the nested permissions in policy requirements and pass the permission set directly to the service's permission-change calculation. Preserve the database storage model, existing HTTP contracts and all documented authorization, lifecycle and audit behavior.

## User Stories

1. As a maintainer, I want the runtime staff assignment to distinguish role, status and permissions, so that its structure expresses the domain clearly.
2. As a maintainer, I want to reuse `StaffPermissions` for the nested permission object, so that the thirteen grants have one shared definition.
3. As a maintainer, I want all staff fact loaders to return the same composed assignment shape, so that service and policy callers can use it consistently.
4. As a maintainer, I want an absent staff assignment to remain absent, so that assignment creation and existing eligibility requirements evaluate correctly.
5. As a newly appointed administrator, I want my assignment to be recognized even when all grants are false, so that my staff lifecycle is represented accurately.
6. As a maintainer, I want permission requirements to distinguish active status from a granted permission, so that eligibility conditions remain explicit.
7. As an owner, I want owner-specific requirements to continue using role and status, so that ownership authority is preserved.
8. As an authorized staff member, I want my configuration editing and participant-permission management authority to remain governed by the corresponding grants, so that the refactor preserves my operations.
9. As a community account reviewer, I want approval and disciplinary actions to retain their existing permission requirements, so that the refactor preserves action eligibility.
10. As a staff assignment manager, I want assignment creation and paused resumption to retain their existing requirements, so that lifecycle operations continue to behave correctly.
11. As an owner, I want revoked staff reappointment to apply the individually requested grant values, so that restoration follows the existing contract.
12. As a paused or revoked staff member, I want my stored grants to remain represented faithfully, so that retained grant values and effective authority remain distinct.
13. As a maintainer, I want permission-change calculation to receive the current permission set and requested changes, so that it has a focused interface.
14. As an authorized grant editor, I want omitted permissions to retain their values, so that a partial update changes only explicitly requested grants.
15. As an authorized grant editor, I want unchanged values to retain the existing no-op outcome, so that unnecessary updates and audit events are avoided.
16. As an audit-history reader, I want permission changes and staff lifecycle events to retain their existing payloads and categories, so that history remains accurate.
17. As an API consumer, I want existing staff records, response fields and status/error contracts to remain identical, so that client callers need no changes.
18. As a maintainer, I want existing inline result queries and fact-query projections to retain their database column references, so that SQL ownership remains clear.
19. As a maintainer, I want the same database submission count, statement boundaries and lock order, so that the runtime composition preserves transaction behavior.
20. As a maintainer, I want the existing independent and local verification gates to pass, so that the refactor has behavioral regression evidence.

## Implementation Decisions

- Keep the internal `Staff` type in the server community feature's types module, alongside `StaffPermissions` (ownership refinement accepted 2026-12-02). Its top-level fields are `role` (owner or admin), `status` (active, paused or revoked), and `permissions` (the complete, required `StaffPermissions` object).
- Reuse the existing `staffFlags`, `StaffFlag` and `StaffPermissions` definitions. Each permission remains a required Boolean, including false grants. Preserve the current names and values of all thirteen flags.
- Retain the flat `tenant_staff_assignments` storage model and the existing flat `StaffRecord` HTTP result contract. The nested shape applies to runtime assignment facts consumed by community policies and services.
- Compose facts at the existing `loadCommunityStaffFacts`, `loadCommunityLifecycleTargetFacts` and `loadCommunityManagementFacts` boundaries after retrieving their database rows. Reuse the existing `selectStaffAssignment` query and existing projections. Use typed mapping and share the mapping where it simplifies these consumers. Keep composition local to the community feature.
- Preserve the distinction between an absent assignment and an existing assignment whose permissions are all false. For left-joined facts retain the existing non-null role presence check. Preserve the existing absent-community, absent-account and absent-assignment representations. Construct a complete permission object only for a present assignment, preserving each Boolean exactly.
- Update policy requirements to access grants through `assignment.permissions`, including dynamic `StaffFlag` lookup, configuration editing and participant-permission management. Keep role and status accesses at the assignment level. Preserve all existing conditions, failure ordering and outcomes.
- Consolidate permission-change calculation and persistence in the private service helper `updateCommunityStaffAssignment` (refinement accepted 2026-12-02). Accept the current `StaffPermissions`, requested `Partial<StaffPermissions>` and an optional status update. Return whether an update occurred and before/after permission details. The reappointment workflow passes active status and writes it with changed permissions in a single statement, including status-only reappointment. The higher-level `changeCommunityStaffPermissions` workflow preserves the ordinary no-op outcome without writes or audits. Keep authorization requirements and semantic audit selection in the domain workflows.
- Preserve existing owner defaults, new-admin defaults, stored grants on paused and revoked assignments, permitted staff delegation, account standing requirements, archive rules, lifecycle transitions, and trusted audit attribution.
- Keep the existing fact loader and policy/service ownership boundaries. Preserve SQL projections, inline service result audiences, history viewer fact projections, query submission count, locking and transaction sequencing, including post-lock fact freshness and retries. Perform composition in TypeScript within the same existing transaction.
- Preserve the existing HTTP schemas, route registrations, command input permission records, and staff record projections. Update internal callers and applicable existing test fixtures to the canonical runtime shape without introducing compatibility representations or parallel production interfaces.

## Testing Decisions

- Use the existing real Auth/HTTP community integration suites as the primary behavioral seam, as confirmed by the user. Test observable operation outcomes and persisted effects through the normal interfaces. Reuse the existing community lifecycle, configuration, records and history suites and existing concurrency/retry coverage.
- Verify existing scenarios for missing assignments, all-false assignments, active assignments with granted permissions, owner authority, paused/revoked assignments, partial/no-op grant changes, reappointment, and permission-change audits. Extend the existing behavioral coverage only where a specific composition regression would otherwise be missed.
- Preserve existing response shapes and error precedence. Run the reviewed HTTP contract and HTTP injection tests along with TypeScript and the existing architecture/layout checks. Preserve the reviewed baseline fixture.
- Run the complete existing database-independent and local verification gates (`npm run verify` and `npm run verify:local`) against the explicit local target. Retain the existing runtime database and concurrency regression suites and their established verification boundaries.
- Review the implementation diff against the documented scope and coding standards. Confirm that the fact projections and statement order, policy conditions, SQL writes and semantic audit payloads remain equivalent. Record actual results and any unverified required checks in the implementation status documentation before completion.

## Out of Scope

- Changes to database tables, permission flags, grants, RLS, functions, constraints or migrations.
- Changes to external HTTP contracts, client types, routes, user interface or user-facing behavior.
- Changes to accepted staff authority, lifecycle rules, role semantics, standing, archive boundaries or audit classification.
- Permission templates, dynamic permissions, additional permission features and ownership transfer.
- Query and transaction redesign, performance benchmarking, unrelated policy or service refactors, and hosted deployment.

## Further Notes

The existing fixed set of thirteen staff grants remains on the assignment table, where the database can enforce owner role/status and grants together. This refactor groups the grants in the runtime representation consumed by policy and service logic. The existing database and HTTP representations continue to serve their respective interfaces. The specification and existing verification boundaries are agreed on 2026-12-02. See the [local verification record](12-implementation-status.md#runtime-staff-permission-composition--locally-verified-2026-12-02) for implementation evidence.
