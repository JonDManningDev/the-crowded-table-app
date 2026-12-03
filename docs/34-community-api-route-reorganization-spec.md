# Implement the API route reorganization — accepted 2026-12-03

Status: implemented and locally verified in the six authorized checkpoints, with [integrated verification](12-implementation-status.md#complete-api-route-reorganization--issue-37) and [integration closeout](12-implementation-status.md#api-route-reorganization--integration-closeout-2026-12-03). Parent #31 and all six children are closed. Deployment has not started. This specification supersedes the path/tag decisions in the November 20 specialized lifecycle commands decision, not its workflow, transaction or audit requirements. It covers the entire agreed route inventory in the root README, including User Accounts and the straightforward Communities path changes.

## Problem Statement

Before this reorganization, the HTTP interface combined ordinary self-service lifecycle requests with administrative commands and scattered other permission-controlled operations across standalone routes. Several short command discriminators became ambiguous as the administrative interface grew. Other application routes lacked consistent feature and own-account namespaces. The developer wants a predictable interface that reflects the actual authority of each operation and preserves the application's accepted domain rules rather than reorganizing business logic merely to match HTTP paths.

## Solution

Consolidate administrative operations into one staff command route with explicit command kinds, expose ordinary self-service requests through resource-specific endpoints, separate own and administrative participant-permission reads, and normalize the remaining paths across the Communities and User Accounts features. The staff commands endpoint groups operations requiring administrative authority derived from an effective staff assignment, including the owner role. Some commands are read-only. Each command retains its own permission, target, lifecycle and eligibility requirements; the endpoint does not give all staff members access to all command kinds. Self-service lifecycle requests are not staff commands and do not use a shared self-command dispatcher.

## User Stories

1. As an API developer, I want administrative operations under one explicit staff command route, so that the HTTP interface communicates its authority boundary.
2. As an authenticated non-member, I want to initiate joining through my entry-request resource, so that I do not need a staff command to become a member.
3. As a person with a pending join or restricted-return request, I want to read my own request, so that I can understand its progress.
4. As a person with an entry request, I want to withdraw the exact request I selected, so that a subsequently created request is not withdrawn in its place.
5. As a community account holder, I want a dedicated deactivation request, so that I can leave under the existing lifecycle rules.
6. As an inactive community account holder, I want a dedicated reactivation request, so that I can return or initiate the existing restricted-return workflow.
7. As a community account holder, I want to read my own participant permissions directly, so that I do not need administrative authority to understand my permissions.
8. As a staff member authorized to approve users, I want an explicit join-request approval command, so that I can approve the correct current request.
9. As a staff member authorized to discipline users, I want explicit suspend, removal and restriction-clearance commands, so that the affected community account transition is unambiguous.
10. As an authorized request-processing staff member, I want to list entry requests, so that I can see the existing approval or disciplinary queue appropriate to my permissions.
11. As an authorized disciplinary staff member, I want a narrowly scoped account review containing standing and revision, so that I can prepare a disciplinary action without receiving unrelated request identifiers.
12. As a community owner, I want to list community account records, so that I can administer the community's roster.
13. As a staff member authorized to grant assignments, I want to list eligible staff candidates, so that I can identify appropriate candidates.
14. As a staff member authorized to grant assignments, I want explicit grant and resume operations, so that new appointment and resumption remain distinct.
15. As a staff member authorized to discipline staff, I want an explicit revocation operation, so that I can withdraw staff assignment authority under the existing rules.
16. As a community owner, I want an explicit reappointment operation, so that revoked assignments can be restored only under the accepted authority and eligibility rules.
17. As a community owner or authorized limited delegate, I want an explicit staff-permission update operation, so that permission updates cannot be confused with participant-permission changes.
18. As an authorized assignment manager, I want to list staff assignments and read individual assignments, so that I can manage their status and permissions.
19. As an effective staff member, I want to read my own staff record, so that I can understand my current assignment without an additional management permission.
20. As a paused or revoked assignment holder, I want the API to treat my retained grants as non-effective, so that the retired own-staff-record access cannot imply current staff authority.
21. As a staff member authorized to manage community permissions, I want to list, read and update participant permissions, so that I can manage them independently of staff permissions.
22. As a community owner, I want an explicit community-details update command, so that owner-only configuration remains separate from ordinary details reads.
23. As an authorized settings staff member, I want to update community settings, so that I can manage the existing configuration without widening its audience.
24. As an authorized content staff member, I want explicit save and delete copy commands, so that I can override or restore the existing community content slots.
25. As a community owner, I want separate archive and restore commands, so that the requested direction of the lifecycle transition is explicit.
26. As an authorized audit staff member, I want a read-only audit command, so that I can retrieve the appropriate history categories and pages without gaining unrelated management authority.
27. As a public visitor, I want a distinct standing-reference route, so that no valid community handle is hidden by that route.
28. As an ordinary authorized community viewer, I want existing public landing, directory, profile, configuration and account-record reads to retain their audiences, so that staff routing does not restrict ordinary use.
29. As a community account holder, I want community profile and preference requests under my own account namespace, so that their caller-relative purpose is clear.
30. As a global account holder, I want preferences, profile, community relationships and blocks under the User Accounts namespace, so that these are consistently owned by the global account feature.
31. As an authorized global-profile viewer, I want discovery and exact-profile reads under the User Accounts namespace, so that their feature ownership is clear without altering profile visibility.
32. As an API caller, I want each command to accept only its own input fields and return its existing distinct result, so that a single route does not create an ambiguous or overly broad contract.
33. As an API caller, I want errors, identifiers, pagination, retries and idempotent outcomes to retain their established meanings, so that a transport refactor does not alter business behavior.
34. As a developer, I want all current callers and tests to use the intended paths, so that there are no obsolete compatibility routes or parallel interfaces.
35. As a maintainer, I want the reviewed API contract and verification evidence to reflect the intended changes, so that the reorganization can be independently checked before future work.

## Implementation Decisions

### Self-service lifecycle and permission requests

Paths in the following tables are relative to `/api/communities/:tenantId`.

| Method and path | Existing operation | Intended behavior |
| --- | --- | --- |
| `GET /accounts/me/entry-request` | `GET /me/request` | Read the caller's current entry request. |
| `POST /accounts/me/entry-request` | `join` | Initiate joining with the existing profile input; preserve automatic approval and pending-request outcomes. |
| `DELETE /accounts/me/entry-request` | `withdraw` | Withdraw the caller's exact join or reactivation request. Require the `requestId` query parameter (approved 2026-12-03). Never implicitly withdraw whichever request is current. |
| `POST /accounts/me/deactivate` | `deactivate` | Deactivate the caller's community account. |
| `POST /accounts/me/reactivate` | `reactivate` | Reactivate the caller's community account or initiate the existing restricted-return workflow. |
| `GET /accounts/me/permissions` | Self branch of `GET /accounts/:userId/permissions` | Read the caller's own participant permissions with no staff permission requirement. |

The verified identity supplies the target of every self-service operation. Preserve current input validation, account/tenant eligibility, exact-request semantics and response outcomes. None uses a `kind` discriminator.

### Staff commands

`POST /staff/commands` accepts the following 25 `kind` values. The existing `POST /commands` kinds and standalone administrative routes are replaced, not retained as compatibility paths.

| Proposed kind | Existing kind or endpoint | Administrative authority |
| --- | --- | --- |
| `approveJoinRequest` | `approve` | `can_approve_users` |
| `suspendAccount` | `suspend` | `can_discipline_users` |
| `removeUserFromCommunity` | `remove` | `can_discipline_users` |
| `clearAccountRestriction` | `clear` | `can_discipline_users` |
| `listEntryRequests` | `GET /activation-requests` | `can_approve_users` or `can_discipline_users`, retaining the respective queue audiences |
| `reviewAccount` | `GET /accounts/:target/review` | `can_discipline_users` |
| `listAccounts` | `GET /accounts` | Owner |
| `grantStaffAssignment` | `grant` | `can_grant_staff` |
| `resumeStaffAssignment` | `resume` | `can_grant_staff` |
| `revokeStaffAssignment` | `revoke` | `can_discipline_staff` |
| `reappointStaff` | `reappoint` | Owner |
| `updateStaffPermissions` | `permissions` | Owner or `can_grant_staff` for the existing limited audit-permission changes |
| `listStaffCandidates` | `GET /staff-candidates` | `can_grant_staff` |
| `listStaff` | `GET /staff` | `can_grant_staff` |
| `readStaff` | `GET /staff/:userId` | Effective staff reading self, or authorized `can_grant_staff` manager |
| `listParticipantPermissions` | `GET /participant-permissions` | `can_manage_community_permissions` |
| `readParticipantPermissions` | Administrative branch of `GET /accounts/:userId/permissions` | `can_manage_community_permissions` |
| `updateParticipantPermissions` | `PATCH /accounts/:userId/permissions` | `can_manage_community_permissions` |
| `updateDetails` | `PATCH /details` | Owner |
| `updateSettings` | `PATCH /settings` | `can_manage_settings` |
| `saveCopy` | `PUT /copy/:contentKey` | `can_modify_content` |
| `deleteCopy` | `DELETE /copy/:contentKey` | `can_modify_content` |
| `archiveCommunity` | `archive` with `archived: true` | Owner |
| `restoreCommunity` | `archive` with `archived: false` | Owner |
| `audit` | `GET /history` | Applicable community-account or staff-account audit permission, or owner |

The archive and restore commands have distinct discriminators; remove the ambiguous `archived` Boolean selector. Retain both existing idempotent outcomes and service operations. All applicable secondary requirements (including combined disciplinary authority, revision checks, archive and target eligibility, and audit-category audiences) remain. No ordinary account, profile, directory, public or configuration-read entitlement moves into staff commands merely because staff can also use it.

### Remaining path changes

| Current method and path | Intended method and path |
| --- | --- |
| `GET /api/community-standings` | `GET /api/public/community-standings` |
| `PATCH /api/communities/:tenantId/me/profile` | `PATCH /api/communities/:tenantId/accounts/me/profile` |
| `GET /api/communities/:tenantId/me/preferences` | `GET /api/communities/:tenantId/accounts/me/preferences` |
| `PATCH /api/communities/:tenantId/me/preferences` | `PATCH /api/communities/:tenantId/accounts/me/preferences` |
| `GET /api/me/preferences` | `GET /api/user-accounts/me/preferences` |
| `PUT /api/me/preferences` | `PUT /api/user-accounts/me/preferences` |
| `GET /api/me/profile` | `GET /api/user-accounts/me/profile` |
| `PUT /api/me/profile` | `PUT /api/user-accounts/me/profile` |
| `GET /api/me/communities` | `GET /api/user-accounts/me/communities` |
| `GET /api/profiles` | `GET /api/user-accounts/profiles` |
| `GET /api/profiles/:userId` | `GET /api/user-accounts/profiles/:userId` |
| `GET /api/me/blocks` | `GET /api/user-accounts/me/blocks` |
| `PUT /api/me/blocks/:userId` | `PUT /api/user-accounts/me/blocks/:userId` |
| `DELETE /api/me/blocks/:userId` | `DELETE /api/user-accounts/me/blocks/:userId` |

The accepted standing-reference path is outside the dynamic community-slug path. Do not use `/api/public/communities/standing-reference`: it would shadow a valid community slug. Do not change the accepted slug grammar or reserved names. Preserve public optional authentication and the existing standing-reference response. All other paths in the accepted README inventory are unchanged, including community creation, public landing and directory, ordinary community details/settings/copy/directory/account/profile reads, and both health checks. Supabase Auth remains separate. The complete intended inventory contains 32 explicit method/path registrations (20 GET, five POST, three PUT, two PATCH and two DELETE) plus 20 automatic HEAD routes. The 25 staff command kinds are operations within one of the POST routes, not separate route registrations.

### Request and response contracts

- The existing lifecycle command fields keep their names, bounds and types except the discriminator and removal of the archive Boolean. The join route accepts the existing `profile` input without `kind`; the deactivate/reactivate routes require no command payload; withdrawal requires the UUID `requestId` query parameter and no body. Preserve their existing success status and workflow result.
- Administrative operations moved from paths and queries accept the previous non-tenant path parameters and query fields in the JSON command body. Preserve `target` for account review; `userId` for exact staff and participant-permission records and participant-permission update; `contentKey` for copy; `after` for candidate and entry-request pages; `cursor` and `limit` for account, staff and participant-permission pages; `target`, `category`, `eventId`, `cursor` and `limit` for audit filters. Keep existing input/output types, cursor semantics, limits and optional/required rules for each operation.
- Administrative edits retain the existing edit fields alongside the `kind` discriminator: details/settings patch fields, `can_post_public_events` for participant permissions, and `text_value` for saving copy. A details/settings update must still contain at least one actual permitted edit field; the discriminator alone is not an edit. Preserve the existing validation bounds and full versus partial staff-permission contracts.
- Use a closed tagged request union with one schema per kind, reject inappropriate or unknown fields, and retain verified caller identity and tenant path as authoritative. Do not accept the former self-service kinds or `archived` selector on the staff route. Keep response serialization operation-specific: each success preserves the former result shape and status, except for the approved review projection revision. In particular, overlapping paginated or metadata record shapes must not select an incorrect serializer, omit required fields or expose unrelated fields. Preserve application error envelopes, status, denial precedence and cache/authentication behavior.

### Deliberate audience and projection revisions

- `readStaff`: self-access now requires an effective active staff assignment. This temporarily retires self-access for paused and revoked assignment holders, superseding the former full own-assignment entitlement in the access matrix. Authorized staff managers retain their existing access, including to paused and revoked target assignments. Any later non-active self-read is a separate product decision.
- `readParticipantPermissions`: the management read no longer admits callers solely because the target is self; the dedicated self endpoint owns that entitlement. Preserve the respective response fields and tenant/archive rules without a parallel legacy interface.
- `reviewAccount`: make disciplinary review staff-authorized only. Remove the self-access alternative and `request_id` result field; the response contains `standing` and `revision`. Own standing and request information remain on the corresponding ordinary endpoints. Approval retains its existing exact-request and revision requirements, with request identifiers supplied by the authorized entry-request queue.

### Architectural boundaries

Keep existing named service operations and their workflow responsibilities, with narrow changes to the reads whose audiences or projections change. Dispatch from the Communities route layer and validate the distinct command inputs and results at the HTTP boundary. Keep the feature route, JSON schema, contract, policy and service ownership boundaries. Keep User Accounts path changes in its own route plugin, health outside authentication, shared authentication in its existing scope, and service construction centralized. Do not move runtime schemas into service/policy logic. Retain service-owned result queries with inline audience conditions and policy-owned facts/requirements. Preserve statement-time authorization and existing transaction/lock ordering and semantic audit behavior. No new database permission flag, storage model, or authorization architecture is needed.

Update current client API adapters, typed request/response contracts, and their callers together. A staff command client must handle each operation's distinct result rather than treating every result as a lifecycle outcome. Use resource-specific self-service requests, not an own command dispatcher. Do not create unused parallel client implementations or implement deferred UI. Remove retired application routes, aliases, tags and obsolete consumers; development-only compatibility policy applies.

## Testing Decisions

The user confirmed these existing verification seams. Prefer behavior through the highest existing seam; no new testing infrastructure is necessary.

- Fastify HTTP injection: verify the complete registered method/path inventory, automatic HEAD routes, typed request/response contracts, every discriminator's dispatch to the corresponding service, validation, strict operation-specific serialization (including paginated and empty results), authentication, error/cache behavior and the intentional path removals. Use the existing HTTP contract, community, User Accounts and health suites as prior art. Check that public exact-slug lookup remains unchanged, including a slug equal to `standing-reference`.
- Real local Auth/API integration: use the existing local community lifecycle, self-service, configuration, records, directory, history, global-account/profile and audit suites through their existing HTTP boundary. Confirm the expected authorization, exact request identity, lifecycle and persistence behavior, distinct self/administrative reads and response projections, existing concurrency, retry, audit and database integrity behavior. Retain the existing runtime database and schema regression gates, without introducing a new database-facing interface for the reorganized API.
- Client API adapter tests: verify methods, paths, query/body fields, kind strings, session identity and representative response handling for current callers. Reuse the existing adapter tests and full client test suite; preserve current UI behavior.
- Review the intentional HTTP registration/schema baseline diff against the entire accepted route inventory; do not regenerate it merely to pass a failing test. Verify unchanged endpoint contracts and all documented deviations, and add focused regression checks for the two approved entitlement/projection changes and separated participant permissions.
- Run focused suites first, server/test TypeScript checks, then the complete independent and local verification gates. Review the scoped diff against coding standards and this specification, update the implementation status and README to distinguish implemented and planned interfaces, and record the actual verification results. Required unavailable or failed checks block completion until resolved or explicitly adjudicated.

## Out of Scope

- Schema, grants, RLS, migrations, staff-flag additions, slug reservations or changes to the database authorization model.
- Additional product authorization changes beyond the agreed staff-record and review revisions and the own/administrative participant-permission split.
- Feature UI work, mock replacement, client navigation redesign, additional deferred endpoints or unrelated code refactoring.
- Compatibility aliases, fallback routes, parallel interfaces or support for legacy clients.
- Hosted database operations, application deployment and production rollout.

## Further Notes

The reviewed HTTP baseline at each checkpoint records its corresponding implementation. The final integrated baseline reflects the accepted changes and remains the current verification input. The accepted product access matrix and specialized community workflow decisions remain authoritative except where this specification explicitly revises them. Ticket publication specified future implementation only. The subsequently authorized implementation and integrated local verification are recorded in document 12; deployment and hosted execution remain separately authorized.
