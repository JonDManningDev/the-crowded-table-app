# Audit recording latency specification

**Status:** Design confirmed and specification published 2026-11-30 as [issue #27](https://github.com/JonDManningDev/the-crowded-table-app/issues/27), verified open with `ready-for-agent` and matching original body. Local implementation and comparison select synchronous batching under [ADR 0002](adr/0002-transactional-audit-batching.md). [Comparison evidence](research/audit-latency-comparison.md) and [document 12](12-implementation-status.md#audit-recording-latency--locally-verified-2026-11-30) record measurement and verification. The candidate requirements below retain the confirmed specification; asynchronous processing was evaluated as a disposable experiment and is not part of the selected runtime. The [hosted database migration and read-only postflight](12-implementation-status.md#hosted-audit-category-migration--2026-11-30) are complete; application deployment and hosted performance measurement remain separate.

## Accepted transaction ownership refinement — 2026-11-30

The following original candidate specification and comparison remain historical evidence. The user subsequently accepted the transaction ownership refinement in [ADR 0002](adr/0002-transactional-audit-batching.md), which supersedes the centrally constructed audit service in the selected synchronous design. [Document 31](31-audit-transaction-ownership-spec.md) is the follow-up specification published as [issue #28](https://github.com/JonDManningDev/the-crowded-table-app/issues/28).

- `withEligibleActorTransaction` owns each attempt's `auditEvents: AuditEvent[]`, supplies it to the work callback alongside `tx`, and submits it after successful work and before commit. Unaudited callbacks ignore the second parameter; empty batches do not query the database. Allocate inside the retry boundary, never in the caller.
- `server/src/shared/audit-event-recorder.ts` exports the audit types/categories, `queueAuditEvent` (the renamed, moved payload-building helper) and `recordAuditEvents`. The former accepts the structural `{ auditEvents, tenant }` context and existing explicit semantic arguments and performs no I/O. The latter accepts the transaction and events and performs one insert for a non-empty batch. Neither opens a transaction, owns a connection or selects semantic events.
- Remove the audit service factory, wrapper and injected dependency; use the existing actor transaction helper directly. Extend `CommunityTransactionContext` rather than retaining a separate `CommunityAuditContext`. Keep the existing policy/service responsibilities, transaction options and trusted attribution unchanged.
- Update all production and test consumers without compatibility exports. Retain the direct transaction test seams and the disposable outbox experiment's source-copy substitution against the new recorder; no alternate runtime persistence interface is introduced.

Verification for this source-only refinement: compare the unchanged HTTP baseline and real local command/history behavior; exercise all audit-bearing workflows, the unaudited and no-op paths, denied/rollback paths, insertion failure and whole-attempt retries (including commit-time failure), concurrent transitions, original provenance and existing direct runtime/external Data API safeguards. Confirm zero audit submissions for empty batches and exactly one for non-empty batches, with representative total request counts unchanged from the measured synchronous candidate. Run the relevant local integration, HTTP, typecheck, lint and build gates and diff review; preserve the original research measurements and database migration record. No schema migration, deployment or new async delivery is included. Implementation and these local verification gates passed; see [document 12](12-implementation-status.md#audit-transaction-ownership--locally-verified-2026-11-30) for the measurements and review results.

## Problem Statement

Community write requests wait for each audit event and its categories to be persisted individually before committing the business transaction. Multi-event operations can require several sequential audit database submissions. Local measurements can substantially understate the production cost of these round trips. The application needs to reduce request latency while preserving every audit record and its existing history access rules.

## Solution

Reduce HTTP request latency while preserving every audit event associated with a successfully committed business operation. The synchronous candidate publishes history at commit. The asynchronous candidate commits the complete audit batch durably with the mutation and publishes it later, targeting visibility within one second under normal conditions. A failed business transaction produces no durable audit events. A failure to persist the batch prevents the business transaction from committing.

Introduce a shared audit service and explicit mandatory categories. Compare synchronous transaction-level batching and a durable asynchronous transactional outbox against the unchanged baseline. Evaluate verified sequential API-to-database round trips under representative non-local RTT scenarios alongside local correctness and performance measurements. Select synchronous batching if it achieves comparable production-shaped performance; select the outbox only if the additional benefit justifies background processing and meets the delivery requirements.

## User Stories

1. As a community member, I want membership and self-service operations to complete promptly, so that audit persistence does not unnecessarily delay my interaction.
2. As a community administrator, I want approval and disciplinary commands to complete promptly, so that I can manage membership efficiently.
3. As a community owner, I want community creation to record all four existing audit events together, so that creation does not require unnecessary database round trips.
4. As a community owner, I want details, settings and website content changes to remain auditable, so that I can review community configuration.
5. As a community owner, I want community creation, archive and restore to have an explicit category, so that I can filter lifecycle history.
6. As an audit reader, I want every event to have an explicit category, so that history is consistently classified.
7. As a community-account history auditor, I want access to my authorized category, so that I can examine account changes without gaining unrelated history access.
8. As a staff-account history auditor, I want access to my authorized category, so that I can examine staff changes without gaining unrelated history access.
9. As an authorized audit reader, I want qualifying dual-category records to appear in either relevant history, so that I can review a change with either applicable audit permission.
10. As a community owner, I want lifecycle and configuration history to remain owner-only, so that mandatory categorization does not expand its audience.
11. As a community owner, I want archived-community history to remain available under existing owner access rules, so that I can review past operations.
12. As an audit reader, I want to filter by category, target and exact event identity, so that I can find relevant records.
13. As an audit reader, I want chronological ordering and reliable pagination, so that I can browse history consistently.
14. As an audit reader, I want historical records to retain their original identity, fields and access after migration, so that existing evidence remains trustworthy.
15. As an audit reader, I want a deferred event to preserve its originating actor, operation ID, timestamp and details, so that I can identify the actual action.
16. As an audit reader, I want the related events from one transaction to appear together, so that I can interpret the operation coherently.
17. As an audit reader, I want asynchronous events to appear within one second under normal conditions, so that history remains timely.
18. As a community owner, I want audit events from committed operations to survive API interruptions, so that a process crash cannot erase history.
19. As a community owner, I want failed and rolled-back transactions to leave no durable audit events, so that history reflects actual changes.
20. As a community owner, I want no-op commands and transaction retries to produce no spurious or duplicate events, so that history remains accurate.
21. As a community owner, I want deferred events to remain attributable when an actor becomes ineligible or a community is archived, so that subsequent changes do not erase evidence.
22. As an application operator, I want failed delivery to be automatically retried and persistent failures reported, so that I can recover history without losing events.
23. As an application operator, I want independent valid batches to progress when another batch fails persistently, so that an isolated problem cannot block unrelated history.
24. As an application operator, I want multiple API instances to coordinate delivery safely, so that scaling does not duplicate or lose records.
25. As an application operator, I want bounded worker concurrency and an independently managed connection pool, so that delivery does not exhaust the HTTP connection pool.
26. As an application operator, I want queued work to recover on restart, so that pending events remain publishable after interruption.
27. As an application maintainer, I want feature services to own semantic event selection and a shared service to own persistence, so that future audit-bearing features can reuse persistence.
28. As an application maintainer, I want storage to reject missing, duplicated or unknown categories, so that every event meets the classification contract.
29. As an application maintainer, I want runtime and external Data API boundaries to remain protected, so that latency improvements preserve trusted attribution and audit integrity.
30. As an application maintainer, I want the baseline and both candidates measured under matching conditions, so that differences can be attributed to the changes.
31. As an application maintainer, I want sequential database round trips counted and evaluated for representative network delays, so that local latency does not conceal production savings.
32. As an application maintainer, I want async delivery costs and history read performance evaluated, so that the selected architecture has an appropriate end-to-end cost.
33. As an application maintainer, I want the selected design and measurement evidence documented and experimental alternatives removed, so that the application retains one authoritative implementation.

## Implementation Decisions

Retain the API's ownership of semantic correctness and completeness under ADR 0001, the API policy implementation plan and the service-owned result SQL specification. PostgreSQL remains responsible for durable storage, structural and reference integrity, trusted attribution and immutable permanent audit records. A queue would change when the records are published, while preserving their durable association with the mutation.

### Shared audit service and transaction boundary

- Feature services select each audit action, explicit categories, target, content key, reason and semantic details based on the original authorized operation and locked facts. The shared audit service handles batch persistence and, if selected, asynchronous publication. Keep community history result SQL and audiences in the community service.
- Collect events within each audit-bearing write transaction and flush the entire batch before commit. A transaction retry rebuilds its batch from fresh facts. Successful no-ops, denied operations and aborted attempts emit no duplicate or spurious audit events. Existing operation correlation and whole-transaction retry rules apply.
- Preserve event identity, tenant, original actor, original timestamp, operation ID, categories and all other audit fields. PostgreSQL must retain trusted attribution in the originating transaction. Deferred processing uses the persisted provenance even when the actor's eligibility or the community's operational status later changes.
- Construct the shared service centrally and pass explicit dependencies. Keep semantic decisions within feature services and the existing policy/service boundaries. Preserve audit storage independence from HTTP schemas.

### Audit categories and history access

Every audit event has a non-empty set of explicitly selected, unique, valid categories. Store the set as an array on the action row in the candidate schema. Retire the separate category table and coordinate the generated types, query schema, runtime manifest, validation and tests. Keep the action type catalog and structural event validation.

| Category | Classification | Audience |
| --- | --- | --- |
| `community_account` | Community account changes | Owner or effective community-account history auditor |
| `staff_account` | Staff assignment, status and permission changes | Owner or effective staff-account history auditor |
| `community_lifecycle` | Community creation, archive and restore | Owner |
| `community_configuration` | Community details, settings and website content changes | Owner |

Apply the existing intended access matrix, including independent audit flags, dual-category history and owner-only archived history. Either applicable audit permission continues to authorize a dual-category record. Mandatory categorization does not grant new audiences. The existing history response includes the category array; extend its typed query filter and response enum to include both new categories. Retain all other response fields, exact event and target filters, ordering, cursor precision, and authorization before pagination.

The baseline community audit writer classified `staff_` and `community_` actions into account categories. Preserve the accepted G-04b/G-04c product classifications: staff assignment creation, active-to-revoked and revoked-to-active belong to both categories; paused-to-revoked belongs only to staff-account history, including when another linked event disciplines the community account. This clarifies the published issue's shorthand for revocation and corrects a baseline writer discrepancy already covered by the existing history test. Preserve all historical stored memberships. Nine currently unclassified action codes need explicit categories:

| Action | Category |
| --- | --- |
| `tenants.insert`, `tenants.archive`, `tenants.restore` | `community_lifecycle` |
| `tenants.update`, `tenant_settings.insert`, `tenant_settings.update` | `community_configuration` |
| `tenant_website_content_overrides.insert`, `.update`, `.delete` | `community_configuration` |

Migrate historical rows by copying their existing category memberships and classifying previously uncategorized community lifecycle/configuration records. Include historical deletion action codes where present. Inventory actual stored action codes and category sets before migration; require every historical assignment to preserve the previous audiences and record identity, fields and timestamps. Resolve any unexpected unclassified action explicitly before applying the non-empty constraint. The controlled migration may backfill the category field, and permanent records remain append-only for runtime roles.

### Candidate A — synchronous batch

Submit the complete transaction's audit batch to the permanent action relation before commit. Use the embedded, validated categories so each audit-bearing transaction needs one audit submission regardless of event count. The existing transaction context supplies trusted actor and correlation attribution. Permanent event references, detail validation and history access remain enforced.

### Candidate B — durable asynchronous batch

Submit the complete transaction's audit batch to a PostgreSQL transactional outbox before commit. Make queued event payloads durable and immutable to ordinary application writers. Store the exact source-transaction identity, contents and provenance needed to publish the batch.

Run the processor within the API application with a small independently managed connection pool and bounded concurrency. Coordinate work across processor instances so each committed batch is safely claimed. A single delivery transaction publishes all of the batch's permanent records and removes its queued records. Use stable event identities and atomic delivery to make retries safe. A failed delivery leaves the batch durable for retry; persistent failures are observable and must not discard the event or prevent independent valid batches from progressing. Recover queued work after process or database recovery. Preserve original timestamps and history ordering; pending events become visible after publication.

The database trust boundary permits the request runtime to enqueue under its verified transaction context and the processor to publish only the stored payload. Use least-privileged worker access without adding a general ability to override actor, tenant or event provenance to the request runtime. Maintain structural/reference validation, independent runtime append-only safeguards, G-02 fences, protected Auth and external Data API denial. Implement worker lifecycle, retry/backoff, graceful shutdown and backlog/error monitoring for the async candidate. A history refresh may reveal newly published events.

### Selection and delivery scope

Prefer the synchronous approach if it achieves comparable production-shaped request latency. Select asynchronous processing only if the additional benefit justifies its operational and delivery complexity while meeting the agreed durability and normal freshness requirements. Record the final selection, evidence and any revised transaction contract in an ADR and reconcile the affected architecture and implementation-status documents. Experimental variants are excluded from the final application's runtime interfaces. Follow the existing checkpoint verification, diff review and independent commit workflow. Hosted migration and deployment require separate authorization.

## Testing Decisions

### Test seams and correctness

Use the existing highest externally observable seam, namely real authenticated HTTP operations on a disposable locally replayed database using the actual application role. This follows the confirmed design's real Auth/HTTP, runtime-role, concurrency, semantic-audit and HTTP contract verification boundaries. Test observable commands, committed state and history, rather than internal call structure. Reuse the existing community command, history, records, self-service and access suites and reviewed HTTP baseline. Update the history category contract intentionally and review allowed changes to the baseline; preserve unrelated results. Verify all existing audit-bearing operations, exact payload/categories/provenance, no-op and failed-path behavior, stale inputs, forced rollback and transaction retry, concurrent transitions and each allowed history audience paired with its nearest denial and direct-bypass check. Cover both new categories, single and dual account categories, archive history restrictions, exact filters, cursor behavior and historical migration parity. Verify runtime integrity, scope, provenance and update/delete denial separately from external REST/GraphQL write denial.

For the asynchronous candidate, test through the worker lifecycle and real durable queue/publication transactions. Cover process termination after source commit, failure before delivery commit, multiple simultaneous processors, replay, worker interruption and restart, actor eligibility and tenant status changes after enqueue, independent batch delivery during persistent failure, and normal delivery lag. Confirm that every committed operation's durable audit batch yields exactly its expected permanent records. Review grants, generated schema, migration replay and populated forward upgrade for both candidates. Complete required local integration, typecheck, lint and build gates and a diff review before adopting a candidate.

### Performance comparison

The existing writer uses one submission for an uncategorized event and two for a categorized event. Source inspection identifies these successful mutation examples:

| Operation | Existing audit submissions | Expected submissions for either candidate | Avoided sequential submissions |
| --- | ---: | ---: | ---: |
| Settings change | 1 | 1 | 0 |
| Membership approval | 2 | 1 | 1 |
| Suspension of active staff | 4 | 1 | 3 |
| Community creation | 6 | 1 | 5 |

These counts are predictions from source inspection. Measure the unchanged baseline and both candidates under matching fixtures, request schedules, database/connection settings and runtime role. Reuse the prior measured authorization/transaction-optimization and tenant-setup comparison patterns. Freeze baseline revision and fixtures, warm pools consistently, alternate repeated runs and cover low contention across communities and high contention within a community. Include actual changes, multi-event operations, no-ops and denials as distinct outcome classes, representative audit history volumes and relevant concurrency/pool settings.

Do not rely on raw local HTTP latency or local percentage differences as the primary selection evidence. Verify actual sequential API-to-database submissions on the request critical path, including transaction setup and commit, and attribute savings to specific eliminated submissions. Distinguish round trips from SQL statements executed internally or concurrently, and request-path work from background work. Report eliminated sequential round trips, database execution cost, transaction and lock duration, connection acquisition wait, throughput, errors and retries. Report local p50/p95/p99 HTTP latency and uncertainty as supporting evidence.

Model or emulate representative non-local API-to-database round-trip delays for baseline and both candidates. Use at least the previously modeled 15, 25 and 35 ms RTT scenarios (planning assumptions for California API to Oregon database), with explicit local versus remote transport assumptions and sensitivity to actual deployment topology. For a serial path, the network contribution scales with the number of sequential submissions times the RTT; account for local transport already present in measured timing to avoid double counting. Report projected absolute and relative savings for each workload and the difference between candidates. If using network-delay emulation, apply equivalent delays to every variant's database connection path, document setup and report results as emulated. Keep projections and emulations distinguishable from measured hosted performance.

At the central illustrative 25 ms RTT, eliminating one, three or five sequential submissions corresponds to approximately 25, 75 or 125 ms of request-path transport savings, respectively, before accounting for other changes in database work, contention and local transport. Verify actual round-trip counts. Both candidates are expected to eliminate the same request-path audit round trips; assess the additional asynchronous benefit through remaining request-path database work, lock/connection occupation and load behavior, including active background processing.

Run the asynchronous candidate with the processor active. Measure delivery lag, backlog growth, worker resource consumption, effect on requests under load and recovery after interruption. Measure history read performance including category filtering and authorization in all variants. Report database work and contention effects separately from projected network savings. Treat unexplained regressions, increased error/timeout/retry rates, durability failures or material history-read regression as blockers to adoption. A comparable local mean by itself cannot settle the architecture choice.

## Out of Scope

- Hosted database migration, hosted performance benchmarking and application deployment.
- Unrelated audit-bearing product features or changes to the existing audit permission model beyond explicit mandatory categorization.
- Changes to semantic action codes, original historical evidence, response fields other than category values, or unrelated HTTP contracts.
- External messaging platforms or standalone worker deployment within this scope.
- Parallel runtime persistence implementations after candidate selection.

## Further Notes

The existing atomic permanent event/category contract remains effective until an alternative has been selected, implemented and verified. Reconcile ADR 0001, API policy and service-owned SQL decisions, the intended access matrix and established history read specification after candidate selection. Issue publication records implementation scope for future execution; implementation, benchmarking and deployment are outside this publication step.
