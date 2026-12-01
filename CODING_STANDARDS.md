# Coding standards

## Redundant preconditions

Evaluate additional mutation predicates against established policy decisions, immutable identifiers, database safeguards and transaction guarantees. Retain predicates that provide an independent guarantee; avoid those that merely repeat an established guarantee. Check whether the guarantee remains valid for the same row at the point of mutation, including after concurrent changes.
