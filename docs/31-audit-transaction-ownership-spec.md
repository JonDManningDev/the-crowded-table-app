**Status:** Published 2026-11-30 as [issue #28](https://github.com/JonDManningDev/the-crowded-table-app/issues/28), locally implemented and verified; see [document 12](12-implementation-status.md#audit-transaction-ownership--locally-verified-2026-11-30). The original issue specification follows unchanged.

## Problem Statement

The synchronous audit batching implementation successfully reduces database round trips, but makes the constructed `AuditService` the outer wrapper for every community operation that records an audit event. Business operations without audit events use the existing eligible actor transaction helper directly. This splits one transaction concept into two interfaces and makes a stateless persistence responsibility appear to own the business transaction. It also duplicates the community transaction context solely to accommodate the event array.

## Solution

Keep the measured synchronous persistence approach, but make audit recording a responsibility inside the existing eligible actor transaction. Each transaction attempt supplies its own event array to the operation. Feature services explicitly select and queue events as part of the authorized workflow; the transaction records the whole non-empty array before commit. Put event construction and persistence in a shared, stateless audit event recorder, not an application-level service. Use one community transaction context for all operations.

## User Stories

1. As an application maintainer, I want one eligible actor transaction interface, so that auditing does not dictate how business operations open transactions.
2. As an application maintainer, I want each transaction attempt to own its audit event array, so that failed attempts cannot leak events into retries.
3. As an application maintainer, I want operations without audit events to use their existing callbacks unchanged, so that I do not need a separate unaudited execution path.
4. As an application maintainer, I want a shared queuing helper to construct event payloads, so that features can reuse consistent construction without handing over semantic event selection.
5. As an application maintainer, I want a shared recording helper to persist a complete batch using the supplied transaction, so that recording owns neither connections nor retries.
6. As an application maintainer, I want the application composition to stop constructing an audit service, so that dependencies reflect actual resources and feature ownership.
7. As an application maintainer, I want one community transaction context containing the event array, so that helpers do not require parallel context types for the same transaction.
8. As an application maintainer, I want fact loaders and policies to retain their existing responsibilities, so that audit recording neither determines authorization nor changes the source of authorization facts.
9. As a community owner, I want creation to record all four existing events together, so that configuration and lifecycle history remain complete without the old per-event round trips.
10. As a community administrator, I want membership approval and staff suspension to retain their measured submission savings, so that the refactor does not undo the latency improvement.
11. As a community member, I want genuine self-service and lifecycle actions to retain their existing audit behavior, so that history accurately represents my actions.
12. As an audit reader, I want the complete batch to become visible immediately upon successful commit, so that I can review the operation without a publication delay.
13. As a community owner, I want successful no-op commands to produce no audit events or audit database submissions, so that history is accurate and requests remain efficient.
14. As a community owner, I want denied or failed commands to publish no audit events, so that history reflects only committed changes.
15. As a community owner, I want audit recording failure to prevent the business mutation from committing, so that a successful mutation cannot lose its required audit history.
16. As a community owner, I want retries after confirmed aborts to regenerate events from fresh facts, so that retries neither duplicate events nor retain stale details.
17. As a community owner, I want uncertain commit outcomes to retain the existing no-automatic-replay contract, so that retries cannot repeat an already committed mutation.
18. As an audit reader, I want actor, operation correlation, tenant, target, action, categories, details, reason and content key preserved, so that audit entries retain their meaning and provenance.
19. As an authorized community-account or staff-account history auditor, I want existing category-based audiences and filters unchanged, so that the refactor neither removes nor expands my access.
20. As a community owner, I want archived history and owner-only lifecycle/configuration history to retain their existing access rules, so that my audit access is preserved without broader disclosure.
21. As an application operator, I want the database's integrity, attribution and append-only safeguards unchanged, so that the refactor does not weaken the trusted persistence boundary.
22. As an application maintainer, I want existing tests and the disposable asynchronous comparison experiment to use the new boundary, so that verification remains meaningful without alternate production persistence interfaces.
23. As an application maintainer, I want the original latency comparison preserved and the refined candidate measured against its submission counts, so that the benefit remains supported by evidence.
24. As an application maintainer, I want obsolete audit wrappers and dependencies removed completely, so that there is one authoritative implementation without compatibility aliases.

## Implementation Decisions

- Retain ADR 0002's synchronous batch persistence decision and all existing category, provenance, history and authorization contracts. This is an ownership refactor of the locally verified implementation from #27, not a new audit design.
- Extend `withEligibleActorTransaction` so its callback receives the transaction and a fresh `auditEvents` array of `AuditEvent` values. Allocate the array inside each eligible attempt, after eligibility succeeds. Do not accept a caller-allocated array or introduce an opt-in audited transaction variant. Callbacks that only need the transaction may ignore the second argument.
- Await successful callback completion, then await `recordAuditEvents` with the transaction and event array before returning the callback result to the transaction executor. A non-empty array is recorded using one insert; an empty array requires no database submission. A callback error skips recording, and an insert failure prevents commit. Preserve the existing server-confirmed-abort retry policy and the no-replay rule for uncertain commit outcomes.
- Introduce the shared server infrastructure module named `audit-event-recorder.ts`, with the event type, existing category definitions and the exported `queueAuditEvent` and `recordAuditEvents` helpers. It is not a constructed service and has no independent lifecycle, database connection or transaction ownership.
- Move and rename `appendCommunityAuditEvent` to `queueAuditEvent`. Keep its existing argument order and payload construction, including explicit categories, target, action, details serialization, reason normalization and optional content key. It accepts a structural context containing `auditEvents` and tenant, without importing community feature types. It appends to the array in memory; it does not persist, classify or decide whether an event is required. No durable queue is introduced.
- `recordAuditEvents` accepts the supplied transaction and event array and inserts the full non-empty batch into the existing permanent audit relation. Do not add an alternate runtime persistence interface. Preserve database-generated and trusted provenance fields.
- Remove `AuditService`, `createAuditService`, `withAuditBatch`, the obsolete top-level audit module and application composition/dependency injection for the audit service. Community operations take their existing database dependency and use `withEligibleActorTransaction` directly. Update all consumers rather than provide compatibility exports.
- Extend the existing `CommunityTransactionContext` with `auditEvents` and remove `CommunityAuditContext`; maintain one context type. Helpers and fact loaders that do not record events ignore the array. Preserve existing context scope, lock ordering, fact-gathering/decision boundaries, transaction options, mutation sequence and explicit event-selection call sites.
- Update category/type imports and direct transaction test consumers to use the new ownership boundary. Update the test-only disposable outbox source-copy substitution to target the new recording helper; retain the original comparison results and do not introduce an experimental application runtime interface.
- Keep the current HTTP endpoints, schemas, returned values, event payloads, category classifications, history SQL and access audiences, database schema, grants, constraints and G-02 archive safeguards unchanged.

## Testing Decisions

- Use the existing highest externally observable seam: real authenticated HTTP operations against the local database using the actual application role. Assert committed state, audit history, outcome, payload and provenance rather than testing wrapper call structure. Reuse the existing community lifecycle, configuration, records, history, self-service, access and transaction-retry suites, and retain the reviewed HTTP baseline unchanged.
- Exercise all existing audit-bearing workflows, including creation, membership entry/return/withdrawal/approval, disciplinary and staff transitions, archive/restore, details/settings/copy changes and participant-permission changes. Confirm exact event sets, fields, categories, correlation and actor attribution. Preserve owner-only, dual-category and independent category-auditor access; pair allowed history operations with their nearest denial.
- Verify successful unaudited operations and no-ops, denied operations, stale inputs, callback failure, audit insertion failure, rollback after recording and retryable errors including commit-time aborts. On retries verify fresh facts and the exact committed event set without duplicates. Preserve existing uncertain-commit behavior. Reuse the existing direct runtime transaction and fault-injection seams where real HTTP alone cannot force these paths or synchronize concurrent transitions.
- Preserve existing concurrent archive, staff-permission, membership and configuration transition coverage, including lock waits, deadlock and serialization retry behavior. Check the existing runtime attribution, scope and append-only safeguards separately from external Data API denial using the established verification clients.
- Measure actual sequential API-to-database submissions against the measured synchronous candidate using the existing audit latency benchmark and matching fixtures. Require one audit insert for every non-empty batch and zero for empty batches. Representative successful total counts remain creation 13 (four events), approval 9, active staff suspension 10, settings change 8; settings no-op 7, denied settings write 5 and history reads 4. Preserve the prior measured evidence and distinguish any new observations from historical baseline and candidate measurements.
- Verify that the disposable outbox comparison's source substitution still targets the recording helper and does not become a production interface; do not reopen the selection of synchronous versus asynchronous persistence.
- Run the applicable full local real Auth/HTTP integration and retry suites, reviewed HTTP contract baseline, runtime/external Data API checks, typecheck, lint, build and diff review. Record actual verification results, failures and any limitations before closing the implementation checkpoint.

## Out of Scope

- Database migrations, schema, grant, RLS, attribution, audit category or audience changes.
- New events, changed event payloads, HTTP contract changes, altered business authorization/workflows or history behavior.
- Asynchronous delivery, production outbox/worker, choosing a different persistence approach, or rewriting historical performance results.
- Hosted migration, hosted performance verification or application deployment.
- Unrelated feature or architecture refactoring and compatibility interfaces for the removed audit service.

## Further Notes

The accepted design is recorded in ADR 0002's transaction ownership refinement, document 30 and the decision register. The original audit-latency comparison and locally verified issue #27 implementation remain the baseline for this follow-up. Reconsider a separately constructed audit service only if recording acquires an independent lifecycle or resource-management responsibility. Implementation and runtime verification are pending; the current issue is a source-only refactor.
