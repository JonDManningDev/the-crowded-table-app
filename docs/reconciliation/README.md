# Temporary reconciliation inventory (#40)

Baseline: `776d015a51fe0ee41929545058232803be5821ef`; delivery parent #39. This directory is a working ledger, not another source of requirements. Keep all legacy sources until integrated retirement (#54). The baseline Git revision remains the source reference after removal.

## Working agreement

1. Find your source sections in the routing inventory below. Read the sections, their accepted amendments and the related sources; line ranges refer to the baseline revision, not evolving worktrees. A source listed for several owners contains different meanings; co-owners extract only their subject, not independently rewrite the same rule.
2. Record detailed reconciliation in **your own** `docs/reconciliation/issue-N.md` (N is the GitHub issue number). Never edit another ticket's ledger. Use the following columns or equivalent structured entries:

   | Baseline source (path + heading/line range/decision ID) | Kind | Surviving meaning or supersession evidence | Authoritative destination (path + heading) or retirement basis | Dependencies / unresolved discrepancy |
   | --- | --- | --- | --- | --- |
   | Example: a decision in the old register | Requirement | State the enduring decision, including limitations | Named topic section | Cross-owner link; no open conflict |

   Kinds: requirement, convention, rationale, open question, status, dependency, superseded. Distinguish accepted, proposed, deferred and implemented. Group related sections only when all meanings and retirement grounds are identifiable. Reference Git/issue history for dated delivery evidence whose enduring content is accounted for. Never mark a source retired merely because its ticket completed.
3. Write only your canonical destinations. Send a cross-owner dependency or material discrepancy to the relevant ticket and record it in your ledger; link, rather than duplicate, the shared rule. Resolve accepted-requirement contradictions before dependent changes. #45 owns product intersections; #53 owns final pointers; #54 checks all ledgers, references and active consumers, removes reconciled sources, then removes this directory.
4. Check your destinations against the accepted source trail and current executable evidence where applicable. Record unresolved facts honestly. No changes to product behavior, schema, credentials, fixtures or hosted state are authorized here.

## Destination and ticket ownership

| Ticket | Canonical destination(s) | Boundary |
| --- | --- | --- |
| #41 | `docs/product/accounts-and-profiles.md` | Global identity/account lifecycle, global/community profiles and account-specific sharing/discovery |
| #42 | `docs/product/communities.md` | Community membership, standing, requests, staff and community settings/audiences |
| #43 | `docs/product/activities-and-participation.md`, `docs/product/competition-and-matchmaking.md` | Activities, admission, seating, guests, invitation, competition/results/matchmaking |
| #44 | `docs/product/communication-and-moderation.md` | Chat, DM, discussion, notification, report/evidence and moderation |
| #45 | `docs/product/vision.md`, `docs/product/authorization.md`, `GLOSSARY.md` | Product vision/scope/navigation; cross-domain privacy, blocks, entitlement/path and lifecycle rules; vocabulary |
| #46 | `docs/architecture/system.md`, `docs/architecture/http-api.md` | Workspace/system, HTTP boundaries/transport, feature layout, registration and contracts |
| #47 | `docs/architecture/persistence.md`, `docs/architecture/authorization-and-audit.md`, existing two ADRs | Data model/integrity, policies/facts/services/queries, consistency, transaction/audit/trust/rationale |
| #48 | `docs/architecture/frontend.md` | Client ownership, routing, integration/state, presentation boundaries |
| #49 | `docs/design/ui.md`, `docs/design/design-tokens.md` | Visual/interaction contracts, token system and visual-change review |
| #50 | `docs/operations/development.md`, `docs/operations/database.md`, `docs/operations/auth-and-deployment.md`, `docs/operations/verification.md`, `supabase/README.md`, `server/tests/fixtures/README.md` | Current runbooks and maintenance safeguards; adjacent READMEs can be concise pointers |
| #51 | `docs/status.md` | Rolling independent subsystem/environment evidence, limits and pending work |
| #52 | Existing verification tooling | Local Markdown link/heading check, not semantic migration |
| #53 | `AGENTS.md`, `CODING_STANDARDS.md`, `docs/README.md`, `docs/agents/*` | Final navigation, progressive disclosure, review and maintenance workflow |
| #54 | All reconciled legacy sources and affected references | Integrated review/pruning/verification; root README separately protected |

The active tenant benchmark plan stays at its existing path unless #54 preserves its bytes and updates the consumer. Source owns actual schemas/routes/files/configuration and inventories whose retrieval is cheap.

## Section routing

The compact register below accounts for every tracked Markdown file at the baseline. Numbered names refer to the exact numbered source under `docs/`. Sections not named separately inherit the containing subject unless a cross-owner rule applies. All legacy files also feed #54's final retirement review. #51 owns status facts embedded in **every** source; other owners must examine those facts for unique normative content before retirement. #50 owns operational/verification procedures embedded in every source; #47 owns authorization and persistence engineering (distinct from product entitlements); #49 owns visual specifics (distinct from architecture and feature semantics).

| Baseline source | Section/topic ownership by issue |
| --- | --- |
| `AGENTS.md` | #53 all standing instructions; #46 five-file/layout/transport and dev-only policy; #47 enforcement/SQL/transactions/audit; #49 design-token rules; #50 verification triggers; #45 intended entitlement terminology |
| `CODING_STANDARDS.md` | #53 reviewer judgments; #47 typed-query and redundant-precondition rationale |
| `GLOSSARY.md` | #45 all terms (domain owners advise on terms) |
| `README.md` | Protected; #54 flags claims only, see baseline notes |
| 01 `vision-and-concept` | #45 core idea, brand scope, audiences/commercial deferral, navigation, MVP/business validation; App sections/remaining decisions split #41 accounts/profiles, #42 communities/administration, #43 activities/championship, #44 Discussion/communications; #49 brand presentation; #50 validation/release conditions |
| 02 `architecture` | #46 Baseline, system responsibilities, domain/service boundaries; #48 client direction; #47 tenant/identity storage, data exposure and infrastructure; #45 product boundaries, money versus access; #50 ops/tooling |
| 03 `database-schema` | #47 conventions/tenant boundary, physical model, constraints/indexing/migration/integrity choices across all sections; #42 standing redesign, tenant identity/website/settings and community entitlement, staff; #41 global identity/preferences/profile lifecycle; #43 events/tables/locations/seats and Championship; #44 Chat/Community/trust/notifications and global communication preference; #45 cross-tenant/privacy boundaries; #51 milestone/direct API/summary deployment evidence |
| 04 `auth-and-multi-tenancy` | #41 verified identity/account creation/deletion and profile-specific access; #42 standing, community creation, lookup/discovery, access matrix community rows, staff/owner, lifecycle, customization, activation/settings; #43 event/table access, address and resource admission; #44 communication protection; #45 access matrix cross-domain roles/privacy/commercial exclusion; #47 enforcement/session/design cases and trusted audit; #50 auth setup and verification; #51 first milestone/relationship summary/communication deployment |
| 05 `frontend-patterns` | #48 Decisions made, dependency conventions, components/data flow, state/types, Auth/query state, conditional abstractions, testing/refactor/presenter boundaries and relationship-list/refactor sections; #45 product navigation; #42 community lifecycle, relationship list; #43 guest/forms/seat/cancellation/Championship; #44 chat/notifications/Discussion; #49 visual language, styling/themes, controls and feedback. #41 profile/preferences semantics |
| 06 `backend-patterns` | #46 execution boundaries/HTTP errors; #47 authority, execution, current policy details, SQL, transaction/state invariants and superseded Advisor RPC premise; #41 profile/join account identity; #42 joining/community lifecycle; #43 event/table rules, seat state, membership exclusion and result protocol; #44 address/chat/content, DM, validation/rate limits, reliable work/notifications; #45 private addresses/shared privacy; #50 deployment/required tests |
| 07 `file-structure` | #46 server nesting, Fastify target, workspace structure; #47 policy/service ownership; #48 illustrative/current trees, routing, refactor progression and all implemented frontend ownership sections; #49 shared controls/presentation sections; #45 accepted routes/navigation meaning. Trees/history retire in favor of source once conventions reconciled |
| 08 `decisions-and-open-questions` | Use detailed decision routing below; all dated sections and their embedded IDs are in scope, including proposed/open questions and supersession grounds |
| 09 `pwa-and-delivery` | #45 mobile product scope, deferred MVP requirements; #48 offline/private client data, updates, mobile/PWA patterns; #44 notifications; #49 responsive experience; #50 delivery stages, acceptance matrix and before-production/validation; individual feature acceptance rows to #41–44 |
| 10 `frontend-prototype` | #48 simulation boundaries, walkthroughs/coverage/validation and source refactor distinction; #45 navigation and reconciled product choices; #41–44 surviving domain behavior in walkthroughs, not mock assumptions; #49 design choices |
| 11 `auth-operations` | #50 status/environment, CLI failures, URLs, Resend/sender, providers, email/security, sessions, limits/IP, attack protection, MFA, logs, performance, review checkpoints/references and deployment procedures; #41 identity and Auth flow requirements; #47 protected Auth/eligibility; #51 historical deployment/refactor status |
| 12 `implementation-status` | #51 all sections (latest comparable evidence per subsystem/environment); #46/47 recent API/SQL/policy/transaction/audit/error/lint amendments and meaningful verification boundaries; #48 structural client refactors; #49 styling/token/review refinements; #50 gates, setup, Windows diagnostics, retained fixtures and cleanup; #41–45 unique realized and still-planned product semantics in implementation sections. Dated counts are history unless latest comparable evidence |
| 13 `ui-style-guide` | #49 all sections: scope, navigation/link/button, layout/scrolling, typography, feedback, spacing, chips, content patterns, cards, settings/account presenters; #48 ownership architecture; #45 product navigation |
| 14 `design-tokens` | #49 all ownership, admission/scales, catalog, every component/batch (including intentional variants and local values), themes, backlog, review/migration gates, final audit, premium-row/other approved refinements and post-extraction impacts; #48 component ownership; #51 historical evidence. Source owns numeric token values |
| 15 `page-refactor-workflow` | #49 accepted agreement/checklist and reusable visual review; #48 presenter/feature/dialog structure across all page plans; #41 account settings/home/profile/Auth; #42 Communities, Community Home, Community Profile/Create; #43 Meet & Play/Championship/ActivityDialog; #44 Discussion/inbox. #51 completion evidence; remaining non-completed requirements route by domain, not retired as completed refactors |
| 16 `intended-access-matrix` | All column/table/query/lifecycle/planned-domain sections by actual resource: #41 user accounts/global and curated profiles; #42 tenant/settings/community accounts/staff/standing/requests/audit authority; #43 resource/participants/invites/competition; #44 chat/DM/reports/notifications; #45 cross-domain field/row/context/consent/block/archive and historical recognition; #47 architecture enforcement references. AM/open decisions detailed below |
| 17 `database-flag-inventory` | #41 user_accounts/profile sharing; #42 community accounts/preferences/permissions, tenant settings/staff/standing; #43 tables/match_players; #44 conversation state and message moderation; #47 canonical names, derived fields and storage; #46 dev-only policy; #51 implemented/proposed status. Source owns actual columns |
| 18 `access-migration-baseline` | #51 result/evidence, applied versions, Advisor findings and backfill; #47 enduring storage/enforcement findings, table/schema/function/trigger/dependency safeguards and accepted changes; #50 validation/inspection procedure; past actual catalog is historical |
| 19 `access-migration-specification` | #47 approved addendum, review summary, physical schema, structured history, archive enforcement, grant/policy/transport/transaction/migration design (retain only current accepted contracts); #41–44 product contracts per resource, especially requests/return, future-domain integration; #45 shared audience/archive; #50 verification/gates; #51 implementation vs earlier draft |
| 20 `persistent-api-transition-proposal` | #46 architecture/service responsibility, boundary and HTTP direction; #47 authorization-to-commit, storage/attribution; #50 ordered release/verification gates and risk; #51 implementation status; amended by ADR 0001/23–34 |
| 21 `final-local-access-audit` | #47 findings/corrections/foundation trust/alternate-surface contracts; #41–45 unresolved entitlement/feature gates by resource; #50 remaining verification/release procedures; #51 evidence |
| 22 `fastify-architecture-refactoring-plan` | #46 scope/feature/parallel organization/plugins/dependencies/contracts, acceptance guidance, workspace/TypeBox and four-file follow-ups (superseded by five-file decision); #47 policy/transaction split; #50 relevant durable verification contract; #51 completed five-phase/eight-checkpoint evidence, historical sequence retire |
| 23 `api-policy-implementation-plan` | #47 scope, schema type generation, function disposition, audit trust, concurrency/retries; #46 HTTP ownership and architecture sections; #50 verification/current generation procedures; #51 published/checkpoint/implementation evidence |
| 24 `tenant-setup-consolidation-spec` | #47 setup/scope/retry/locking and diagnostics conventions (implementation decisions/test boundaries); #50 enduring verification/benchmark procedure; #51 local evidence; old ticket/story lists historical |
| 25 `service-owned-result-sql-spec` | #47 fact/result SQL separation, inline audiences and verification contracts; #46 feature-file responsibility/transport boundary; #51 local evidence; historical scope/stories retire |
| 26 `trusted-api-runtime-reads-spec` | #47 trusted fact reads, grants/G-02 and integrity fences, retained exceptions; #50 actual runtime/external role verification; #51 local evidence |
| 27 `community-public-access-simplification-plan` | #42 confirmed product target, scope/deferred and narrowed checkpoint; #43 official visibility/admission/guest rules; #44 scoped chat/DM/history; #41 own profile/history; #45 shared audience language/privacy; #51 current checkpoint facts only |
| 28 `community-public-access-checkpoint-spec` | #42–45 broader accepted future product contracts by resource; #47 database/API clauses if still current; #50 verification; #51 narrowed first-checkpoint status. Read 27 before adopting any implementation proposal |
| 29 `community-read-snapshot-spec` | #47 read contract, consistency and lock boundaries; #50 durable verification; #51 completed checkpoints |
| 30 `audit-recording-latency-design` | #47 accepted ownership amendment, batching, audit-category and durable transaction design, alternatives/tradeoffs (ADR 0002); #42 category/audience product requirements; #50 verification safeguards; #51 historical performance/local/hosted evidence |
| 31 `audit-transaction-ownership-spec` | #47 transaction collection/recording and rollback boundaries; #50 verification; #51 completed delivery |
| 32 `runtime-staff-permissions-spec` | #47 runtime permission composition/fact boundaries; #42 staff authorization behavior; #51 local evidence |
| 33 `community-typed-service-queries-spec` | #47 enduring typed-query preference, excluded constructs; #53 review convention; #51 completed checkpoint evidence |
| 34 `community-api-route-reorganization-spec` | #46 HTTP method/resource/ownership rules incl collision-safe routing/closed commands; #42 staff/review/participant audience changes; #41 User Accounts namespace semantics; #47 service/auth/fact and transaction contracts; #50 required verification; #51 completed checkpoints |
| `docs/README.md` | #53 navigation/index/precedence; #51 all dated status paragraphs; #45 product scope/terminology; #41–44 domain decisions in Best next steps; #46–50 applicable accepted amendments/ops prerequisites; old pointer sources all reconcile |
| `docs/adr/0001-api-policy-ownership.md` | #47 all (accepted choices, amendments, alternatives, rationale, consequences; revise superseded SQL ownership/audit boundaries); #46 supporting architecture pointers |
| `docs/adr/0002-transactional-audit-batching.md` | #47 all (accepted synchronous choice, cost/tradeoff and later transaction ownership refinement) |
| `docs/agents/domain.md` | #53 task triggers, ADR admission and workflow; #45 glossary role |
| `docs/agents/issue-tracker.md`, `triage-labels.md` | #53 all tracker/dependency/triage operations |
| `docs/agents/windows-verification.md` | #50 operational recovery/safeguards; #53 keep on-demand agent workflow and route to runbooks |
| `docs/research/audit-latency-comparison.md` | #47 correctness/selection/rationale; #51 comparison limits; #50 repeatable measurement principles |
| `docs/research/auth-transaction-optimization.md` | #47 candidate design, lock/snapshot/freshness/retry/integrity conclusions; #50 reproducible measurement plan; #51 local results; source-comment dependency #54 |
| `docs/research/regional-latency-sources.md` | #47 modeled rather than measured latency rationale; #51 evidence limits; historical research recoverable in Git |
| `docs/research/secondary-auth-investigation.md` | #47 tenant scope, retained eligibility/caching integrity, recommendations; #50 measurement procedure; #51 measurements/projection limits |
| `docs/research/secondary-auth-postgresql-notes.md` | #47 evaluation/visibility and integrity hazards; #50 profiling procedure |
| `docs/research/tenant-setup-benchmark-plan.md` | #50 active reproducible benchmark input; #47 design/consistency rationale; #54 preserve bytes/consumer |
| `supabase/README.md` | #50 hosted/local setup, credentials, readiness, migration and verification, fixtures/Advisor follow-ups; #47 invariants/enforcement/attribution and actor caller contract; #41–45 product semantics embedded in pre-cutover sections (historical restrictions not product rules); #51 deployment/evidence; adjacent README retains current pointers |
| `server/tests/fixtures/README.md` | #50 reviewed input provenance, ownership/immutability/regeneration and hosted opt-in safeguards; #46/47 fixture boundary rationale; #51 reviewed revision/status facts; #54 preserve all bytes and reconcile inbound links |

## Decision register and access matrix routing

These two sources cross all topical scopes. Use their decision IDs, not dates alone, to reconcile amendments.

- **08, lines 3–280** (through API policy direction): #46 route reorganization, HTTP schemas/names/sections/nesting, state-conflict response; #47 typed queries, staff permission composition, focused requirements, transaction/audit/fact loaders, command coordination, trusted runtime, context setup, result SQL, snapshot/lock design; #42 owner standing, entry request/withdrawal and public access; #41 own global profile audience; #53 JavaScript lint/review convention; #51 dated evidence. Identify actual product changes in the route reorganization separately from route placement.
- **08, Established direction (D-001–042)**: #45 D-003/004/005/006/007/008/014/016/031; #43 D-009/010/012; #44 D-011; #45 D-013 commercial deferral; #49 D-015/040; #42 D-018–021/023/024/026/027/032/033; #41 D-022/025/028–030; #46 D-001/002/017 (D-017 superseded by workspaces); #50 D-034; #48 D-035–042. Cross-resource privacy decisions #45 and storage guarantees #47.
- **08, Personal/community and Events/tables/invitations (D-043 onward)**: #45 personal versus community scope/navigation, cross-feature entitlements, privacy/block effects; #43 resource states and participants; #42 staff/standing/permissions and community lifecycle; #44 communications/moderation; #41 account/profile lifecycle; #47 physical design and transaction constraints. Reconcile individual D IDs by subject, including all follow-up annotations.
- **08, Hosted setup / Proposals / Superseded assumptions / Initial readiness / Remaining setup/broader MVP questions / Client architecture review questions**: #50 setup/release; #51 dated readiness; #45 broad product scope and superseded initial assumptions; #41–44 P/Q rows by affected domain; #48 client architecture open choices; #47 schema/authorization design proposals. Preserve questions as open, not default decisions.
- **08, Decision maintenance and D-121/122/123**: #53 maintenance workflow (superseded by #39); #45 intended navigation; #48 routing/ownership; #49 controls/tokens; #51 milestone status.
- **08, Direct Data API, Security Advisor, and subsequent AM/G/other follow-ups through cleanup**: #41–45 product field/row/access/lifecycle decisions by domain, regardless of earlier transport; #47 persistent enforcement and database/storage decisions (latest amendments supersede Data API direction); #46 workspaces/HTTP; #50 operational procedures; #51 evidence; #53 cleanup/verification maintenance. Preserve accepted target names, not aliases. Read every lower-level dated heading and amendment.
- **16, AM-01–AM-08**: AM-01 #41 (profiles) / #45 participation and shared-consent; AM-02 #41 discovery/profile, #43 activity/matching, #45 sharing isolation; AM-03 #42 standing/archival, #41 profile/account, #45 history/lifecycle; AM-04 #45 blocking/privacy, #41 profile projections, #43 resource effects, #44 DM/selectors; AM-05 #42 staff/standing/permissions/audit audiences, #44 moderation/discipline; AM-06 #42 request audiences/transitions, #41 global deactivation/bans; AM-07 #42 public pages/directory/settings, #43 admission, #44 chat, #41 own profile/history; AM-08 #43 matching/competition, #45 revocation/history/blocks, #44 communication. #47 G-02 and technical field/row enforcement. Other open rules route by resource as in the table, including Q-005/007–016 and deferred production rules.

## Known reconciliation hazards (resolve or carry to owner)

| Owners | Baseline evidence / instruction |
| --- | --- |
| #41/#42/#45 | Earlier public/profile audience grants, directory assumptions and inactive access differ from AM-01–07 and Nov 14 profile-block amendments. Apply the latest accepted audience, not older examples; exact-target profile access and enumeration are separate. |
| #42/#43/#44/#45 | 27/28 and AM-07: broader Home/About/good-standing gates, public official visibility, independent admission, participant chats and own Profile/History are accepted future requirements; removing two flags was only the narrowed checkpoint. |
| #42/#44 | 08/16 older staff authority/discipline/audit annotations vs later accepted audit delegation, suspension/clearance, combined discipline/report flags, owner standing/entry requests and Dec 3 staff-review entitlement. Product owner keeps authoritative classification; engineering owner links. |
| #43/#44/#45 | Older booking/block, private-chat, competition and cancellation descriptions must reconcile later AM-04/08: guests independent, ongoing activities preserved, competition communication-only effects, mutual full-profile denial, historical recognition and precise address/chat lifecycle; do not invent co-host or competition field rules. |
| #46/#47 | 06/19/20/22 describe older Data API/RPC/triad/four-file/policy-owned result SQL designs; ADR 0001, 23–34 and accepted 08 amendments establish five files, service-owned result SQL, current runtime/transaction/audit boundaries. Do not preserve temporary implementation restrictions as product rules. |
| #47/#50/#51 | Older status says G-02 and policy/hosted work pending; latest recorded hosted migration is 39 through 20261130000100. Preserve distinction between local source, hosted DB, hosted app (not deployed), and fresh evidence. |
| #49/#48 | 14/15 old batch gates and extraction inventories overlap current design rules; retain approved visual exceptions, open candidates, theme deferral and review agreement without retaining unrelated historical mappings. |
| #50/#54 | Benchmark plan and reviewed fixture identities are live inputs; historical-looking filename is not evidence of dispensability. |
| #53/#54 | Current instructions demand historical phase/checkpoint retention and chronological records; #39 explicitly replaces that workflow. Root README remains protected. |

These are routing and supersession hazards, not new business decisions. Topic owners must report any material discrepancy that cannot be resolved from accepted amendments.

See [baseline measurements](baseline.md) and [inbound reference index](inbound-references.tsv) for reproducibility and final-cutover work.

### Decision ID locator (08)

Primary owners are listed here; route cross-domain clauses as above. This locator is not a substitute for reading the decision and its accepted amendments.

| Ticket | Additional D/P/Q IDs and focus |
| --- | --- |
| #41 | D-111–114 (profiles/discoverability); Q-016 account/profile fields, account portions of D-097/103 |
| #42 | D-054, D-070, D-097–107 (standing, staff, lifecycle, permissions); D-109/110 resource consequences with #43; P-001/002/010 community consequences; Q-010 discipline portions |
| #43 | D-046–053, D-055–063, D-065–080 (resource admission, seats, cancellation, manager/location rules; communication consequences to #44), D-108–110, D-116–119 resource consequences; P-004/005/006 (separate examples/supersession), Q-005/007/008/011/012 |
| #44 | D-068/074/078 notification and chat clauses; D-081–096 DM/chat/reports/moderation; D-100/106 history/discipline; D-116/117 communication block consequences; P-007/009 outbox/realtime proposal; Q-006/009/010/015 |
| #45 | D-043–045, D-064, D-100 shared history, D-115–119 shared block/privacy, D-120 revised by D-121/122; P-001/002/003/010, Q-003/004 (commercial deferral), cross-domain Q-010/016 |
| #47 | D-056/057 transactional structure, D-066 lifecycle storage, D-083/095 conversation uniqueness, D-105 owner invariant and related schema contracts; P-006/007 physical/proposed design |
| #48 | D-120 routing/presentation (revised by D-121), P-008/009/011 (offline, realtime and historical layout) |
| #49 | D-065/098/101/117 enduring confirmation/interaction convention, D-120/122 visual semantics |
| #50 | Q-002/013 (setup and production readiness), Q-006 operational channels, P-007/008/009 operational portions |
