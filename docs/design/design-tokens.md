# Design tokens

Read this before choosing, adding, changing, migrating or retiring shared design values; consult [UI design](ui.md) for their visual/interaction meaning. CSS definitions are authoritative for actual values; the approved role decisions here are authoritative for selection, ownership and change.

## CSS-native ownership

Use CSS custom properties as the sole token source in [client/src/styles/tokens](../../client/src/styles/tokens/), imported in primitive-then-semantic order from the global CSS entry after font imports.

- primitives.css: invariant reusable raw foundations (palette, families and bounded spacing).
- semantic.css: default-light roles, responsive mappings and justified public component contracts.
- Colocated CSS Modules: component structure, internal composition, responsive rules, states and private values. Parent owns external placement/gaps. Global styles own resets, element defaults, typography foundations and genuinely shared conventions. Move only exclusive rules with a component; preserve shared consumers and winning cascade.
- Future themes.css responsibility is reserved; no alternate theme file or fixture yet.

No JSON/generation step, styling dependency, Sass/Tailwind, cascade layers, arbitrary tenant CSS or universal Card abstraction. All deprecated aliases from the completed extraction have been removed; new code references current contracts directly.

## Naming and admission

| Kind | Grammar | Example |
| --- | --- | --- |
| Primitive | `--ct-ref-<category>-<value-key>` | `--ct-ref-space-12` |
| Semantic | `--ct-<role>-<property>[-<state>]` | `--ct-action-primary-background-hover` |
| Public component contract | `--ct-cmp-<family>-<part-or-variant>-<property>[-<state>]` | `--ct-cmp-notice-pending-icon-color` |
| Private component variable | `--_ct-<family>-<part>-<property>` | `--_ct-insight-icon-size` |

Lowercase kebab case, full CSS property terms (color, background, font-size, line-height, border-radius, box-shadow; size can coordinate dimensions). State last: hover, pressed, selected, selected-hover, disabled, current (route); implement only actual states. Sparse palette keys describe existing colors, not a calibrated scale or permission to fill missing steps.

1. Identify the actual purpose; consume the entire relevant role combination. Reuse existing semantic roles directly rather than per-component aliases. Keep equal-valued independently governed roles distinct (e.g. heading/eyebrow, section/action-footer spacing, action/nav/Link state, Tabs label/indicator, separate action hover paints, destructive border/foreground).
2. For ordinary composition without an applicable role, choose the approved 4/8/12/16/24/32px bounded spacing primitives. These six are intentional even if unconsumed; do not generate arbitrary multiples. Preserve approved separate 27/22px card padding, 18px grid gap, 20px row padding, 5px label/meta gap, 9px card radius and 6px/43px control radius/minimum height. Type metrics are purpose-specific, not a general mathematical scale; preserve px and root sizing.
3. If nothing fits, explain the need before adding a value. A public token must express a reusable foundation, independently governed role or intentional theme contract: document purpose, owner, value/source, consumers or contract need, theme dependency and verification. Direct semantic values (including shared action hover/pressed shadows) avoid one-consumer primitive indirection. Numerical equality or literal repetition is insufficient. No general radius, shadow, motion, font-size or expanded palette scale.
4. Prefer CSS for structural values (0, auto, percentages, flex, aspect ratio, media thresholds and geometry). Document each component-local design exception beside the rule or in design docs: purpose, why approved roles/scales don't fit, why local ownership is correct. Private variables coordinate repeated dimensions or paint within the owner without publishing an unnecessary theme API. Preserve legacy discrepancies without promoting them into public roles.
5. Changes to shared tokens require direct and aliased consumer-impact analysis (component families, all states, responsive mappings and theme/overlay effects). Record intended impact and verification; obtain approval of any visible change before execution. Deprecation requires replacement or local ownership rationale, consumer migration list and removal checkpoint after zero consumers; no indefinite compatibility aliases.

Use the UI role combinations for body/meta/eyebrow/heading and emphasized featured date. Raw palette primitives serve genuinely palette-specific use (divider stone, decorative serif family, native checkbox forest accent), not borrowed card/action/heading roles. Button and ActionLink share action appearance including transition and shared focus geometry; text Link, NavItem, filter states and local-view Tabs have independent roles. Notice variant background/icon pairs and border, and the three Tabs paint roles, are public component contracts because of independent state governance and future theme mappings. All other specialized presentation stays local unless a concrete need justifies a contract.

Breakpoints stay literal media queries (700/950/1200/1600px; existing local 1100px and 720px carousel container fit). Native var() does not provide media-query thresholds. Do not introduce preprocessing or adjust existing cascade/breakpoints in an extraction.

## Local design ownership

Refer to [UI design](ui.md#shared-presentation-families) for approved component measurements and variants. Preserve other local decisions in their CSS owners; these are not generalized scales or approved new shared roles.

- Controls retain ordinary 12px/500 labels, ghost 11px/600, small 11px/34px, local navigation label/gap/indicator, 19px horizontal action padding and 5px vertical ghost padding and 9px ghost gap. FilterChip's pill, icon gap and height are dedicated composition; label alignment and state remain independent of Tags.
- Modal shell/header surface and content padding use shared card roles; title uses approved card-heading size/leading/color. Inherited forest foreground and stone header divider remain palette uses, not heading-text or card-outline roles. Sticky-header stacking, 18px/25px header padding (15px/18px at ≤700px), 15px header gap, 20px direct-h3 separation and the shell measurements in the UI guide are local dialog composition, not general spacing/radius/elevation or public token contracts. Outer border and direct-paragraph paint remain local pending visual review; classify these and the inherited foreground for any future complete theme contract.
- Native input/select/textarea border/background/placeholder, 7px corners, 11/13px padding, 110px resizable textarea, selection paint and checkbox accent remain local/base legacy treatments. Form error paints and switch track/thumb/travel/radius/checked paints/.15s motion are not a new universal form, feedback or motion contract.
- Specialized artwork stays local: Avatar identity palettes/circle/ring and caller sizing, Icon/Botanical currentColor SVG with aria-hidden geometry, GameArt's private palette triples and invariant illustration details. No universal decorative/icon color or icon size scale; explicit icon size is caller-owned. Preserve caller masks/crop/transforms/placement and original art symbols; theme-dependent caller paint still requires classification.
- Shell brand/motto/caption typography and botanical placement, translucent header, sidebar surface/selection overrides, member/guest and unread indicators, skip-link pair and footer brand paint are shell treatments. Retain App offsets/max-width/padding/bottom clearance and top/bottom navigation cascade. Global focus/transition/reduced-motion rules remain in force.
- Feature modules own specialized internal geometry and local artistic/status paint: Home welcome artwork/hero and placeholder rhythms, community hero/weekly strip/calendar, Profile sidebar/decorative statistics/favorite artwork and form spacing, Meet & Play intro/divider, Championship podium/table/labels, Discussion map/topic/card/reply composition, Auth mixed-purpose status banner and Create Community form/summary sizing, activity meter/price/chat, preview benefits/gate and inbox rows. Do not turn a generic palette use into a semantic success role or substitute matching spacing roles with different meanings. Preserve actual winning layout and paints (e.g. preference footer 24px rather than overridden 25px; ghost cancellation rather than ineffective danger declaration; direct Modal paragraph rather than overridden muted paint).
- Existing module comments document legacy/local geometry and ownership. Inspect them and actual selectors before modifying. Retain shared form/search/filter/section-heading/benefits/round-icon rules with live consumers; a shared-looking class name in a module is not a global consumer.

## Themes and overlays — contract accepted, implementation deferred

Default light is the only implemented theme. Future supported themes use curated identifiers at app root or community subtree. Exact palettes/presets, persistence, density/font/corner choices remain open (CA-005); no arbitrary CSS, settings schema or unapproved branding options.

Each theme boundary, including a nested default-light reset, explicitly maps the complete published theme-dependent contract, even unchanged roles. All public semantic paint roles (including borders, focus and action shadows), Tabs and Notice variant paints and future public component paints must participate. For initial color-only themes type metrics/families, spacing, radii, dimensions and duration stay invariant; typography/density themes require separate approval.

CSS aliases resolve on the element declaring them before inheritance: a child override of a referenced token does not recompute an inherited alias. Map each theme role directly to invariant primitives or approved raw values at each boundary. Rebind any semantic-to-semantic alias at that boundary or remove the need for it. Never override primitive palette to simulate a complete theme. Public component contracts inherit from the scope, with no redeclared default masking inherited values; private variables may resolve the public contract locally.

Native dialog top-layer rendering preserves DOM ancestry and in-tree theme inheritance. A future out-of-tree portal/dialog must carry its origin theme identifier on a per-overlay wrapper with the complete mapping, update when origin changes and preserve nested overlays; never change whole-app theme for one community dialog. Review backdrop/native-control color-scheme explicitly. Before shipping: classify all legacy palette consumers and local theme-sensitive paint (including categorical tags, identity tones, shell, native fields, feedback/actions/dialog states) and resolve or cover visual discrepancies. Keep invariant illustration palettes local unless separately approved. Verify root alternate, nested alternate, nested default reset, unchanged-role resets, aliases, public component contracts, in-tree dialogs and external/nested overlays. No alternate-theme implementation or browser fixture until scheduled.

## Review backlog

These observed differences remain unresolved, not approved new roles. Preserve during appearance-only refactor; schedule separate visual review and reconcile any later source changes before acting.

| Candidate | Decision needed |
| --- | --- |
| Standard stone outline versus activity #e2e5d9, hero #dde3d3, banner #dfe5d5, Modal #e4e7d9 | Actual surface distinctions or drift? |
| Dialog direct-paragraph #7c8a6c versus body role; native field border #d7dccf, surface #fffefa, placeholder #8b9186, selection #d7e0cd; form/error paints | Classify text, native-control and feedback roles before convergence. Auth mixed status/error palette not purely positive. |
| Search focus #82956f vs shared #ad704c; global disabled .5 vs filter .55 | Intentional distinctions or drift? |
| Calendar metadata leading 1.4 vs 1.8; table chat 11px mobile vs 16px field direction | Density exception or discrepancy? Mobile focus zoom compliance not claimed. |
| Configurable HeroFeaturePanel, PromotionalBanner and FeaturedActivityCard h4 inherits DM Sans/700 vs serif/400 h2/h3 | Normalize family/weight independently of semantic level? Preserve size/leading. |
| Sidebar ≤1200px bottom nav vs shell 1200/950/700 transitions; intermediate personal navigation availability; local mobile selection #e3eada/#2b5139 | Review responsive reachability and mobile selected paint before themes. |
| Shared Heading desktop 31px separation vs 24px general/mobile; decorative text and brand/art palettes | Decide intentional editorial rhythm and decorative variants; preserve until reviewed. |

Separate accessibility review: text/icon/placeholder/focus contrast against actual surfaces (including Auth error/status and small footer type), 9/11px legibility at actual 200% zoom/increased text spacing, 34/36/43px target sizes and spacing, disabled readability, focus, keyboard/dialog/backdrop treatment, screen-reader/OS accessibility. Prior extraction and viewport comparisons do not close this backlog.

### Ordinary spacing audit candidates

A literal matching a primitive is a review candidate, not an instruction to replace it. Recheck JSX consumers, specificity, shorthand/longhand, matching module/global classes, responsive overrides and actual rendered cascade. The corrected final audit distinguishes obsolete declarations (removed), active/state-dependent values and responsive-only values. The remaining review is separately gated:

- Global .account-actions 16px gap is visible only when signed-out Sign in/Create Account siblings coexist; loading and signed-in differ. Candidate ref-space-16.
- Global .check-label 8px important gap, shared .actions 12px gap, and .form-row 16px desktop gap are ordinary composition candidates; retain specificity and the 10px mobile override. AccountPanel/Topbar modules are independent.
- Later page extractions resolved the previously identified Championship Overview step gap/margin, Discussion guideline icon margin, member/recommendation/spot heading margins, Discussion reply padding and community-profile interest gap: these now use ordinary spacing primitives in their owning modules. Preserve distinct local offsets (e.g. step heading top 2px, inner interest label gap 6px) and guideline visibility at ≤950px. Do not revive deleted global selectors.
- Removed account-panel/community-row competing margins are not candidates. CommunityCard now owns 24px internal composition; CommunitiesList section gap owns external spacing. Premium margin-zero and aligned setting rows supersede the old gap/margin proposals. Shell/compact-tab/search/table scale-aligned insets remain documented local composition, not an automatic new cleanup batch.

## Visual-change and refactor workflow

Use one reviewed page/component family at a time. Follow the repository's brainstorm/document/execute/verify/update workflow; completion does not authorize the next family. Preserve appearance by default, list deliberate visual corrections separately and seek approval. Separate structural extraction, token extraction, accessibility/design refinement and domain changes.

1. Read accepted decisions, feature requirements, architecture, privacy and operational evidence. Inventory actual states, copy, real/mock boundaries, shared selectors/token consumers and proposed scope, ownership, names, props, responsibilities, state/API lifetime, primitive reuse and discrepancies. Preserve production persistence and simulation lifetime; don't turn failure into mock success. Plan what to retain, migration/retirement, effects and verification before implementation. Stop for plan review and record approval.
2. Measure baseline before changing CSS: settle asynchronous content, load fonts, capture computed styles and screenshots on actual consumers, including direct/transitive shared ones. Establish allowed changes and unchanged comparison fields (type, margins/padding/gaps, dimensions, alignment, paint, state/cascade). For appearance-only work expect equivalence; don't regenerate a baseline merely to clear a difference.
3. Execute only approved changes. Keep existing semantics, keyboard behavior, callbacks, form constraints, routing and responsive rules; review specificity/source order and class usage before moving shared CSS or deleting aliases. Use feature/module ownership rather than duplicate abstractions. Preserve locally justified values where general-role substitution changes appearance.
4. Verify as applicable:
   - Font-loaded baseline/candidate computed styles, screenshots, geometry, content, contrast and wrapping at mobile/tablet/desktop and both sides of actual affected breakpoints (700/950/1200/1600px, component fit as relevant). Verify long content/accents, optional slots, 200% actual zoom and increased text spacing; disclose unavailable checks.
   - Actual route/history/new-tab/active semantics; keyboard Tab, Enter/Space, focus-visible, selected/hover/pressed/disabled/loading states, action vs submit, conditional and narrow layout; dialog close/Escape/backdrop/content click/focus restoration, long title/content and internal scrolling. Check shared consumers and no unrelated visual changes. Exercise relevant empty/error/retry/loading/saving/success, drafts, stale completions and identity transitions.
   - Use live read-only states and visibly marked isolated fake-service/local fixtures for destructive or identity-sensitive actions; verify fixture URL/identity before acting. No real sign-out, saves, reservation, credentials or hosted changes in structural verification. Remove temporary fixtures before final gates.
   - Run build, lint, relevant behavior tests and CSS/inline custom-property audit: undefined references/fallbacks, cycles, valid property types, unused public aliases and zero-consumer removal. Inspect remaining raw values by role/cascade, not literal count. Bounded spacing foundations may remain unused; other public contracts require consumers or explicit approved contract.
5. Review diff for only approved scope, document changes/ownership, measured results and limits, remaining work/deployment status; stop for completion review. Update next plan only after acceptance. A passing appearance comparison is not proof of domain correctness, hosted readiness, theme support or accessibility certification.

The completed legacy extraction sequence is not a standing directive to migrate more components. Preserve approved exceptions and use this process for separately authorized work.
