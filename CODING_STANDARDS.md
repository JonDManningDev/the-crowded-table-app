# Coding standards

Review changes against the approved issue scope, the relevant product requirements and architectural conventions reached through [AGENTS.md](AGENTS.md) and the [documentation index](docs/README.md). The following require judgment beyond the executable checks.

## Typed queries and raw SQL

Prefer the typed Kysely query builder where it clearly expresses the query. When introducing or materially modifying raw SQL, inspect the installed Kysely API for the necessary constructs before accepting a manually declared result type. Retain parameterized raw SQL where clearer; preserve the deliberate exclusions, statement/locking boundaries and result semantics in the [query model](docs/architecture/persistence.md#query-model).

## Redundant preconditions

Evaluate additional predicates on mutations against established policy decisions, immutable identifiers, database safeguards and transaction guarantees. Retain predicates providing an independent guarantee; avoid mere repetition. Verify that the established guarantee concerns the same row and remains valid at mutation, including after concurrent changes. Use the [transaction and consistency contract](docs/architecture/authorization-and-audit.md#transactions-locks-and-consistency).

## Ownership and verification

- Check the actual responsibilities and dependencies, not just file names: [HTTP API](docs/architecture/http-api.md), [authorization and audit](docs/architecture/authorization-and-audit.md) and [frontend architecture](docs/architecture/frontend.md) own their design conventions. Apply product entitlements and lifecycle rules independently of transport and storage.
- Review the scope, independence and adequacy of evidence against [verification](docs/operations/verification.md). Passing mechanical checks is necessary, not proof of product correctness or visual equivalence. Preserve reviewed inputs and distinguish injection, real local API/database, external client and hosted evidence.
- Keep mechanical rules in the executable lint configuration, feature-layout checker and test suites; keep judgment-based guidance here. Preserve JavaScript undefined-variable enforcement for tests, scripts and tooling, including Node globals and exclusions for generated/ignored evidence; resolve unresolved references rather than suppressing the rule.
