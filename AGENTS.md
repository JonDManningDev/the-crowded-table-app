# Project workflow

Before substantive work, use the [documentation index](docs/README.md) and read the relevant authoritative references below. Continue from the established stage: **Design → Planning → Implementation → Verification → Completion**. Use the [documentation maintenance workflow](docs/agents/documentation.md) to reconcile requirements, plan approved delivery in GitHub Issues, verify each authorized slice, update current evidence and prune superseded documentation. Do not restart an accepted design or expand the approved scope.

Accepted product requirements (including unimplemented ones), approved engineering conventions, actual implementation and open questions are distinct. Current explicit user instructions take precedence. Source and mocks establish implemented behavior, not intended product rules. Resolve material conflicts or missing business rules with the maintainer before dependent work; never invent a decision or rewrite requirements to accommodate an accidental implementation difference.

## Task-triggered reading

Read all applicable references; follow their cross-domain pointers only where relevant.

- **Product or domain behavior:** read the owning [product reference](docs/README.md#product), including its audience, lifecycle and open rules; use [domain guidance](docs/agents/domain.md) and the [glossary](GLOSSARY.md). For scope or navigation, read [vision](docs/product/vision.md).
- **System, workspace or dependency boundaries:** read [system architecture](docs/architecture/system.md).
- **Backend services, routes or transport:** read [HTTP API architecture](docs/architecture/http-api.md), [authorization and audit architecture](docs/architecture/authorization-and-audit.md) and [persistence](docs/architecture/persistence.md) for the five-file ownership model, service-owned result SQL, policy facts, plugins, contracts, typed queries, transactions and storage.
- **Authorization, privacy, grants, rows/fields, data access or lifecycle changes:** read [shared product authorization](docs/product/authorization.md), the affected domain requirements, [authorization and audit architecture](docs/architecture/authorization-and-audit.md) and [persistence](docs/architecture/persistence.md).
- **Client routes, providers, feature ownership, state or adapters:** read [frontend architecture](docs/architecture/frontend.md).
- **UI, shared components or styling:** read [UI design](docs/design/ui.md) and [design tokens](docs/design/design-tokens.md), including the visual-change and batch-review gates.
- **Installation, environment, credentials, migrations or deployment:** read the relevant [operations runbooks](docs/README.md#operations) and [current status](docs/status.md). For Windows/sandbox/tool failures, use [Windows verification](docs/agents/windows-verification.md).
- **Implementation, verification or review:** read [verification](docs/operations/verification.md), relevant subsystem requirements and [coding standards](CODING_STANDARDS.md). Review against the approved scope as well as standards; a required failed/unavailable check blocks completion until resolved or explicitly adjudicated.
- **Issues, specs or triage:** use the [issue tracker](docs/agents/issue-tracker.md) and [triage roles](docs/agents/triage-labels.md).

## Consequential guardrails

- Define the actor, operation, row, field, enumeration and context before designing access. Design tables, grants and policies for accepted intended use; omit queries/functions for features without a UI. Flag conflicting existing grants/policies before implementing; do not preserve an accidental restriction with a workaround.
- Authorize persisted data through the verified-identity application API and current database facts; serialize sensitive checks and writes. Use the least-privileged runtime role and preserve independent G-02 archive RLS, protected Auth, storage integrity, trusted attribution and append-only audit. The API owns product authorization and semantic audit completeness. Verify allowed operations, nearest denials, alternate/direct surfaces (including retained grants, policies, functions and embeddings), stale inputs, retries and concurrency at the real runtime/client boundary. Injection alone is not database verification.
- Preserve reviewed HTTP/catalog baselines and active verification inputs; never regenerate them merely to accept drift. For each authorized delivery checkpoint, pass applicable tests, review the diff and commit independently.
- Use CSS Modules and existing CSS-native tokens by purpose. Analyze shared consumers and obtain approval for visible changes before changing design; maintain appearance in extraction work. Complete the documented batch review before beginning another family.
- Protect the curated root [README.md](README.md): change it only with separate explicit permission. Before finishing, flag affected sections (stack, structure, API routes/services/patterns, startup or verification instructions), including documentation links and status claims.

## Development-only compatibility policy

Remove obsolete compatibility wrappers, aliases, fallback paths and parallel interfaces when encountered; update current callers rather than maintaining previous implementations. Preserve required stored data/history. Before proposing live production with real users, replace this policy and document production compatibility and migration requirements; see [system architecture](docs/architecture/system.md#development-compatibility-and-production-transition).
