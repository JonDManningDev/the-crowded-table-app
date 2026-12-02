# Coding standards

## Typed queries and raw SQL

Prefer the typed Kysely query builder where it clearly expresses the required query. When introducing or materially modifying raw SQL, verify whether the installed Kysely API supports the necessary database constructs before accepting a manually declared result type. Retain parameterized raw SQL where it is clearer, as permitted by the [API policy implementation plan](docs/23-api-policy-implementation-plan.md).

## Redundant preconditions

Evaluate additional mutation predicates against established policy decisions, immutable identifiers, database safeguards and transaction guarantees. Retain predicates that provide an independent guarantee; avoid those that merely repeat an established guarantee. Check whether the guarantee remains valid for the same row at the point of mutation, including after concurrent changes.
