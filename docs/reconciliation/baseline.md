# Baseline measurements and live dependencies (#40)

Measured 2026-12-04 on the clean baseline checkout at 776d015a51fe0ee41929545058232803be5821ef, before adding this temporary directory. This is a documentation inventory/measurement, not new application, database or hosted verification.

## Corpus

| Scope | Documents | Checkout bytes | Size |
| --- | ---: | ---: | ---: |
| Internal Markdown under docs/ | 47 | 2,801,675 | 2.672 MiB |
| All tracked Markdown | 53 | 2,908,189 | 2.773 MiB |
| Internal index + decision register + implementation status | 3 | 868,551 | 848.2 KiB |
| Always-loaded root AGENTS.md | 1 | 11,503 | 11.2 KiB |

Matches issue #39: 47 internal files, 2.67 MiB; index/register/status are 31.0% of internal bytes (61,977 + 266,763 + 539,811); AGENTS 11.2 KiB. Use checkout bytes under the same Git/Windows line-ending settings, not Git object size (which can differ). Code, images, fixture JSON and generated/ignored records are outside this measurement. Exclude the temporary reconciliation directory from intermediate volume comparisons.

Repeat from a clean checkout using PowerShell; use the same procedure after #54:

```powershell
$files = @(git ls-files '*.md' | Where-Object { $_ -notlike 'docs/reconciliation/*' })
$internal = @($files | Where-Object { $_ -like 'docs/*' })
function Measure-ReadingPath([string[]] $Paths) {
    $unique = @($Paths | Sort-Object -Unique)
    $sizes = @($unique | ForEach-Object { (Get-Item -LiteralPath $_).Length })
    $bytes = ($sizes | Measure-Object -Sum).Sum
    [pscustomobject]@{ Files = $unique.Count; Bytes = $bytes; KiB = [math]::Round($bytes / 1KB, 1) }
}
Measure-ReadingPath $internal
Measure-ReadingPath $files
Measure-ReadingPath @('docs/README.md','docs/08-decisions-and-open-questions.md','docs/12-implementation-status.md')
Measure-ReadingPath @('AGENTS.md')
```

## Representative reading paths

Scenario-based whole-file exposure proxy, not measured model tokens or claim that an agent necessarily reads every byte. Current AGENTS requires index, decision search and applicable documents; these are representative relevant branches. Deduplicate files, exclude source-code reads from both before/after, and report any changed routes or targeted sections honestly. At closeout exercise the same scenarios from AGENTS through the applicable pointers, using current names and adding only reachable essential references.

Every baseline path includes AGENTS.md, docs/README.md and docs/08-decisions-and-open-questions.md (common cost: 340,243 B). Additional files listed below are exact inputs to Measure-ReadingPath (prefix bare numbered filenames with docs/).

| Scenario | Additional baseline files | Files | Bytes | KiB |
| --- | --- | ---: | ---: | ---: |
| Product: account/profile access | 04-auth-and-multi-tenancy.md; 03-database-schema.md; 16-intended-access-matrix.md; 19-access-migration-specification.md; GLOSSARY.md (root) | 8 | 850,184 | 830.3 |
| Backend: authorized service operation | 20-persistent-api-transition-proposal.md; adr/0001-api-policy-ownership.md; 23-api-policy-implementation-plan.md; 25-service-owned-result-sql-spec.md; 22-fastify-architecture-refactoring-plan.md; 07-file-structure.md; 16-intended-access-matrix.md; CODING_STANDARDS.md (root) | 11 | 737,420 | 720.1 |
| UI: shared component styling/token change | 05-frontend-patterns.md; 13-ui-style-guide.md; 14-design-tokens.md; 15-page-refactor-workflow.md | 7 | 808,662 | 789.7 |
| Operations: local DB verification | agents/windows-verification.md; supabase/README.md (root-relative); server/tests/fixtures/README.md (root-relative); README.md (root); 12-implementation-status.md | 8 | 975,245 | 952.4 |

Expected new routes: #41/#45 product profile and authorization; #46/#47 backend HTTP and persistence/authorization; #48/#49 frontend/UI/token rules; #50/#51 operations/verification/status. Determine final targets by actual #53 pointers, not a preselected file-count target.

## Executable dependencies and reviewed inputs

Retain the following source and fixture content. Git object IDs identify exact baseline bytes; compare file blobs with git rev-parse REV:path at final cutover. Use git hash-object for any relocated file under equivalent Git attributes. No fixture run against hosted data or credential changes are authorized.

| Active input | Consumers / safeguards |
| --- | --- |
| docs/research/tenant-setup-benchmark-plan.md (aaeddf5284937ffdb56d87e544ce50dcdb69d3fe) | server/tests/tenant-setup-benchmark.mjs:606 reads the plan as bytes and line 607 copies it into exclusive-create evidence output. Keep input at current path or verify identical bytes and update the consumer. Retain pinned baseline/candidate, workload counts/order, source/fixture evidence and cleanup constraints. |
| server/tests/fixtures/http-contract.json (063d455a7f082c8dfaa204f0f1ce6b4368656f93) | server/tests/http-baseline.test.mjs; community-http.test.mjs; user-accounts-http.test.mjs. Reviewed HTTP schema/registration/canonical ordering baseline. Do not regenerate to accept drift. |
| server/tests/fixtures/policy-catalog.json (69f39d22810cbd467fa5c47bd148e725b92909d9) | server/tests/policy-catalog-local.test.mjs; hosted-api.mjs; server/scripts/hosted-policy-checkpoint.mjs. Review candidate output in ignored server/test-results/policy/local-catalog.json, never overwrite reviewed input automatically. |
| server/tests/fixtures/hosted-policy-baseline/before-catalog.json (06493d079f5def53c4eba08f6ee38d649b1d315f) | Hosted harness and checkpoint: original reviewed catalog; baseline pre-checkpoint refuses overwrite; preserve exactly. |
| server/tests/fixtures/hosted-policy-baseline/before-data.json (971e4a979cdebcd3471c3603ae384bd1cb0a6870) | Hosted harness and checkpoint compare original counts/checksums; preserve exactly. |
| server/tests/fixtures/hosted-policy-baseline/before-integrity.json (01a9337288c82cb9d3ab3a829209856e770f02b2) | Hosted harness and checkpoint prove independent integrity; preserve exactly. |

The fixture README and Supabase README own baseline documentation/provenance at present; #50 moves safeguards into current runbooks while retaining concise pointers. #51 retains latest meaningful verified fixture boundaries; #54 proves unchanged input identity and verifies actual consumers. Local fixtures require explicit loopback stack and restricted runtime credential; never redirect local fixture tests to hosted data or reset/rotate credentials to clear an environmental failure. Hosted fixtures require separate explicit opt-in, reviewed baseline, pinned project/TLS/runtime checks and independent cleanup/preservation proof.

## Inbound references

inbound-references.tsv is a baseline literal reference index (source path, source line, spelling including fragments, possible tracked target). It includes local Markdown path strings in prose, links and non-Markdown source/config files. Ambiguous basenames and unresolved literals are deliberately flagged as candidates, not asserted valid links. Same-document fragment-only links and URLs are outside this literal index; #52 checks actual Markdown links/headings, #54 checks every retained pointer and non-Markdown consumer.

In addition to the active benchmark reader and fixture consumers above, baseline source references requiring review:

- client/src/components/ui.module.css:114 and client/src/styles/tokens/primitives.css:1 refer to docs/14-design-tokens.md; #49 supplies new token owner, #54 repairs comments.
- server/tests/auth-optimization-benchmark.mjs:15 refers to docs/research/auth-transaction-optimization.md; #47/#50 route durable conclusions/procedure, #54 points to new owner or immutable Git revision.
- server/.env.example:29 refers to supabase/README.md for SSL trust configuration; #50 keeps a valid pointer or #54 redirects it.
- Markdown references include AGENTS and CODING_STANDARDS, internal index, ADRs, old decision/status links, agent workflows, Supabase and test-fixture READMEs. Re-run a tracked-consumer search after integration because source positions may change.
- Example reproducible tracked-consumer search: `git grep -n -I -E '(\.md#|\.md\b|tenant-setup-benchmark-plan|policy-catalog\.json|http-contract\.json|hosted-policy-baseline)' -- ':!package-lock.json'`. For bare relative filenames inspect each old basename separately; distinguish local path from text example.

## Root README review flags (not authorized for edits)

| Section | Review at closeout |
| --- | --- |
| Current Status | Dec 3 dated development focus predates overhaul; new rolling status separately records documentation completion, not new production evidence. |
| Directory Structure (Top-level Folders) | Description of docs/ as product decisions, architecture, implementation evidence and operations changes to topic-owned references/current status. |
| Verification | #52/#54 adds Markdown link/heading check to existing independent gate: describe new coverage if user authorizes. Windows runbook links must remain valid. |
| Local Installation Instructions | Confirm Supabase README/operational pointers and commands remain valid; no setup change intended. |
| Tech Stack and API Documentation / Feature-oriented Organization | No dependency, route/service behavior or code-layout changes intended; confirm final diff. Product Summary may now link to canonical intended requirements only with separate permission. |

## Verification scope

At #40: compare the baseline tracked file set to the section-routing register, inspect the known tracked consumers and input identities, reproduce the corpus/path measures, verify new temporary files/diff. No new automated checker, application change or database/hosted execution; the integrity gate is #52 and integrated verification is #54.
