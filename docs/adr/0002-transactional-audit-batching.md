# Persist transaction-local audit batches synchronously

Accepted 2026-11-30 (issues #27 and #28). Collect feature-selected semantic events in the eligible actor transaction per retry attempt and persist the complete non-empty batch once, immediately before commit. Store mandatory validated categories on each event. Synchronous batching retains atomicity and immediate history while removing repeated event submissions without adding a processor lifecycle.

## Considered options

- Per-event insertion: representative creation, staff suspension and approval required six, four and two audit submissions respectively. Batching reduces each to one.
- Durable transactional outbox: the tested outbox also reduced each to one request-path submission and demonstrated delivery/recovery, but its additional worker work established no meaningful production-shaped latency advantage. Both alternatives have the same modeled transport savings at the evaluated 15/25/35 ms RTTs; this is not a hosted latency measurement. Synchronous persistence avoids independent queue, processor and delivery management.
- Separate audit service wrapping transactions: the original measured design worked, but recording is a responsibility of eligible actor transactions and has no independent resource lifetime. The accepted refinement makes that transaction own the batch; shared recorder helpers are stateless.

## Consequences

Mutations and their audit records commit or roll back together; current history is visible at commit. The API owns semantic correctness and completeness under [ADR 0001](0001-api-policy-ownership.md); storage preserves provenance, integrity and immutable records. See [authorization and audit](../architecture/authorization-and-audit.md#semantic-audit-and-persistence) for the current transaction and recorder conventions.

Reconsider asynchronous delivery if measured future audit work has meaningful additional request-path benefit over synchronous persistence. A future outbox must retain durable source-transaction evidence, original IDs/actor/time/operation/categories/details, immutable queued payloads, atomic publication of a complete batch with stable IDs and exactly-once permanent records, retry/recovery without loss and a normal delivery target within one second. Independently managed least-privileged processor resources, safe claims across instances, bounded concurrency, graceful shutdown/backoff and backlog monitoring are needed for that option; it must not widen runtime provenance authority. Reconsider separate recording infrastructure only if independent lifecycle/resource ownership emerges. The historical comparison and local evidence remain recoverable through Git and issues #27–28; see [status](../status.md) for current evidence.
