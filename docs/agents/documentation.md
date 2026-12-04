# Documentation maintenance

Use this workflow for design, delivery, verification and repository documentation changes. The [index](../README.md) locates authoritative owners; [AGENTS.md](../../AGENTS.md) governs task scope and guardrails.

## Source authority and reconciliation

- **Product:** topic references own accepted intended behavior and business rules, including unimplemented features. Keep unresolved choices adjacent to their affected requirement. Distinguish established requirements and accepted direction from proposed or illustrative choices (not mandates), preferred conventions (scale to actual complexity), open questions and deferred features. Introduce tools or abstractions only when there is concrete need. Use the [glossary](../../GLOSSARY.md) for shared terms, not repeated terminology tables.
- **Engineering:** architecture owns accepted boundaries and non-obvious implementation constraints; design owns visual/interaction and token rules; operations owns runbooks. ADRs own significant decisions' rationale and reconsideration conditions. Coding standards own review judgments.
- **Source:** migrations, route registrations, source layout, manifests, configuration, scripts and executable tests own readily discoverable implementation facts and mechanical checks. Preserve costly-to-reconstruct rationale, constraints and intentional exceptions, not duplicate inventories.
- **Scope and evidence:** GitHub Issues own approved delivery specifications, acceptance criteria, dependencies and detailed implementation evidence. [Status](../status.md) owns latest meaningful implementation, verification and deployment evidence.

Current explicit maintainer instructions take precedence. Distinguish accepted intent from actual source and observed verification. Reconcile a discrepancy against accepted amendments, relevant ADRs, Git/issue history and source; if a material conflict or business rule remains uncertain, identify it and resolve with the maintainer before dependent work. A ticket, mock, existing grant, current route or failing test does not silently supersede accepted requirements. An agreed change to intent is an explicit update to its owner.

## Delivery lifecycle

Continue from the authorized stage; do not reopen settled decisions.

1. **Design:** identify affected requirements, open questions, domain terms, engineering conventions, permissions/lifecycle and verification seams. Resolve consequential questions with the maintainer; update authoritative references and, where warranted, an ADR. Done when all behavior needed for the proposed slice is accepted and the scope is clear.
2. **Planning:** publish approved delivery specification and independently reviewable tickets through the [issue tracker](issue-tracker.md). Include acceptance criteria, dependencies, applicable verification, out-of-scope boundaries and affected owners. Done when the approved work and required checks are identifiable in the issue; authorization to design is not authorization to implement or deploy.
3. **Implementation:** follow accepted requirements and the ticket's scope; update current callers and any affected owners. Surface material discrepancies before dependent changes. Done when the implementation meets the agreed scope without silent variances or compatibility mechanisms.
4. **Verification:** exercise agreed seams with focused checks, then required broader gates in [verification](../operations/verification.md); review the diff against both standards and spec. Record check revision, date, target/environment, actual results and limitations; separate local and hosted evidence. Required failed or unavailable checks block completion unless explicitly adjudicated. Each authorized independent checkpoint needs successful required verification and review before its commit.
5. **Completion:** reconcile all affected references, update rolling status, resolve or explicitly retain open work, prune superseded material and verify links and live consumers. Close approved delivery tickets with evidence and limitations, preserving history in Git and issues. Flag protected root README impacts separately. Done when every changed requirement/convention, affected dependency and current evidence has one accurate owner and required gates pass.

## Decision records

Update routine decisions directly in their topic owner; incorporate resolved questions into the requirement and remove the superseded wording/question. Admit an ADR only when the choice is meaningfully expensive to reverse, surprising without context and involves a genuine tradeoff. Record the decision, context, viable alternatives/tradeoff, consequences and meaningful reconsideration conditions. Link from affected topic owners. Preserve existing substantial ADR identities and consolidate accepted amendments in place; use Git history for earlier forms. Do not maintain a parallel chronological decision register.

## Rolling status and evidence

Maintain independent entries in [status](../status.md) for subsystem and environment. Replace superseded evidence in place with the latest meaningful comparable result, not a dated append-only milestone log. Record the relevant revision or issue and date, actual check and outcome, material scope/limitations and pending work. Keep independent local application, local database/browser, hosted database deployment and hosted verification, hosted application release and product/production readiness evidence distinct. A new local result does not erase hosted evidence, and a database migration is not a hosted application release. Historical checkpoints, detailed counts/commands and reports remain recoverable from Git and issues; link only the useful evidence.

## Pruning and verification

- Maintain one authoritative home per meaning. Use explicit task-triggered pointers, co-locate related constraints and keep root instructions for essential workflow and consequential guardrails. Remove redundant wording and stale summaries instead of layering new text over them.
- Retire completed specs, superseded plans and historical implementation records from active documentation only after accounting for enduring requirements, approved future behavior, rationale, open questions, latest evidence and actual consumers. Recover history from Git and GitHub Issues rather than duplicating it in active archives.
- Before moving/removing a file, search tracked Markdown and non-Markdown references (including code, scripts, config, comments and executable readers); repair pointers. Preserve reviewed fixture bytes, baseline guards and active benchmark inputs; follow [verification](../operations/verification.md#reviewed-verification-inputs) and its performance safeguards. Keep generated evidence in ignored test-results locations, not as new active documents.
- Run the actual Markdown path/heading check (`npm run verify:docs`) and the applicable verification gates, review the diff and exercise changed task-specific reading paths. A valid link is not proof of semantic reconciliation.
- Protect the root [README.md](../../README.md); only edit with distinct explicit permission. Flag affected claims, links, stack, layout, API/service patterns, startup and verification sections without silently changing them.
