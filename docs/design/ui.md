# UI design

Read this for visual presentation, navigation/control semantics, responsive layout, feedback, or review of a UI change. [Design tokens](design-tokens.md) owns CSS representation, admission, theme and visual-change gates; feature requirements own content, eligibility and operation outcomes. Existing simulations do not establish product policy.

## Visual language

The Crowded Table — Games • People • Belonging. Warm, cozy, human, welcoming and slightly editorial: a beautiful community club, not corporate SaaS, neon/esports or childish styling. Use warm cream, forest green, sage, muted peach/rust/terracotta, natural wood, botanical illustrations, original board-game artwork and initials, rounded cards, serif titles, readable sans-serif copy and generous whitespace. Preserve brand lettering, quotes, illustrations, chart/map geometry and other decorative typography/paint independently of content and feedback roles. A decorative variant palette remains undecided.

## Typography and rhythm

These are approved application-wide roles. The token definitions own the exact CSS values; use size, leading and color together unless a documented intentional exception applies.

| Role | Visual purpose |
| --- | --- |
| Body | DM Sans, regular, 13px/1.8; descriptive copy, explanatory/status messages and setting labels. Strong body text remains 600. |
| Metadata | 11px/1.8; secondary facts, locations, handles, roles, statistics labels, help text and tags. Warm gray replaces the former green-gray for readability; preserve its distinction from body green. |
| Eyebrow | 9px/1.6; uppercase section/category labels (including Coming soon), contextual tracking/weight; distinct from heading even at the same color. |
| Page / hero | Libre Caslon Display, 400, 1.1 leading; page title 48px (36px at ≤700px), hero clamp(36px, 4vw, 54px). |
| Card / subsection / item | Serif, 400, 1.2 leading; 30/24/20px respectively. |
| Featured date | Intentional body-size/leading, heading-green color and weight 600; not ordinary description or metadata. |

Use semantic HTML headings for hierarchy and explicit visual heading roles independently (e.g. data-heading). Do not change element levels to obtain font size. Preserve existing contextual weight/tracking. Statistics values, decorative initials/quotes, action/navigation labels and inputs have distinct purposes.

- Use warm off-white standard cards with line-color outline, 27px padding (22px at ≤1200px) and 9px corners. Specialized cards may have their own structure, not a universal React Card. Preserve the profile summary's specialized composition.
- Parent stacks own 24px section gaps; multi-column grids use 18px and switch to 24px when stacked. Avoid child/trailing margins competing with these gaps.
- Internal comparable settings/list rows use 20px vertical padding, block secondary metadata 5px below its label, and shared divider treatment. Standalone cards use card padding instead. Account and community preferences and premium rows share this row pattern.
- Card-ending actions have 24px separation from preceding content/divider (owned by the footer) and 12px wrapping action gaps. Do not double the gap with preceding list margins.
- Premium placeholders use margin-zero lists; the paragraph owns the 16px pre-list separation, row content/control gap is 20px and Manage replaces a switch without forcing equal heights. Preserve semantic lists and outline destinations. The removed temporary subscription Notice and extra list margin are not design precedents.

## Controls and navigation

HTML semantics determine behavior, appearance determines emphasis. Extend existing control families; ordinary destinations remain native links even when styled as buttons.

| Behavior | Control |
| --- | --- |
| Internal content destination | Link (React Router Link) |
| Persistent route-aware menu | NavItem (React Router NavLink) |
| External URL / in-page fragment | Native anchor or router-compatible link as appropriate |
| Prominent destination | ActionLink, shared action appearance, native link/new-tab behavior |
| Operation, modal/popover/dropdown, expand/collapse | Button (native button, default type="button") |
| Submit | Explicit type="submit" |
| Local view or filtering | Native pressed-state button (Tabs / FilterChip), not ARIA tablist or route link |

Use declarative router navigation, preserving path/search/hash and route-relative behavior. Use imperative navigation for workflow transitions after success. Derive active route and aria-current from NavLink (exact matching unless the destination owns a subtree); do not duplicate route state. Keep text links, action priority and navigation selection visually distinct, even when paints match. Primary, secondary, outline, ghost and destructive Button/ActionLink appearances share action styling; nav has its own hover/current indicator and weight. Specialized cards, chips and icon controls may use unstyled Button with their own styles. Unavailable destinations are omitted or explanatory noninteractive text, never superficially disabled anchors; pending commands use genuine disabled/loading buttons and replace unavailable optional links with text.

Use semantic labeled navigation landmarks, accessible names, focus-visible styling, keyboard activation, hover feedback, contrast and consistent hit areas; indicate selection with more than color. Do not add redundant role or aria-current overrides. Decorative icons are aria-hidden beside meaningful text; icon-only controls need their own accessible name.

Account route tabs are a labeled nav of exact destinations (Home, Profile, Communities, Settings); personal sidebar/mobile navigation is one padded account link, active through its subtree, with first-character badge, ellipsized display name, or Your account when missing. Community destinations match exactly; community avatar is a named link. Sign in is a header text link, Create Account outline ActionLink, Sign Out a button opposite the breadcrumb; Start New Community and available premium Manage/Explore are destinations. Modals, retries, filters and save/send are actions.

## Responsive layout and accessibility

Mobile is the primary context; preserve comfortable desktop keyboard use and safe-area/mobile ergonomics. Keep the same responsive browser/installed experience. Reserve a stable document scrollbar gutter and one shared aligned content container. Account content uses the full tab width, including community lists. Never impose a document minimum width. Wrap content, long names and controls rather than squeeze type or hide essential information. At ≤700px place page actions beneath heading copy. Keep the full My Account / destination breadcrumb at every width: mobile header can grow, wrapping breadcrumb/actions using 12px vertical padding and row gap with existing 20px horizontal inset. Do not hide the leaf; desktop unchanged.

On app-layout route changes reset scrolling to the top before paint so the breadcrumb remains visible; focus main with preventScroll, while the explicit Skip to content link still scrolls to its target. At smaller widths the sidebar gives way to bottom navigation; personal navigation must remain reachable (intermediate-width issue in the token review backlog). Keep dense calendars and data tables scrolling within their own regions, preserving table semantics, not document-wide overflow. Mobile native inputs/selects/textarea remain 16px to avoid focus zoom (table-chat discrepancy remains open). Use labeled native fields rather than speculative Input/Select abstractions.

Review actual loaded fonts with multiline titles, accents/descenders, long uninterrupted names, long content and text-spacing overrides. Prefer natural phrase wrapping to clipping, unnecessary forced breaks or isolated short final words; existing intentional hero breaks may survive if readable. Check 360/390px, tablet and desktop, adjacent breakpoints and narrower layouts as needed, actual 200% zoom, keyboard focus, text-spacing overrides, screen-reader status and touch targets. Viewport checks are not a substitute for actual zoom or assistive-technology testing. Assess text/icon/placeholder/focus/disabled contrast against real surfaces and interaction states; report rather than silently redesign approved colors. Keep reduced-motion behavior.

## Feedback and confirmations

Accepted direction, with shared toast/validation infrastructure still deferred:

- Explicit API actions report concise outcome-specific success/failure with an icon (e.g. “Account profile updated.” / “Failed to update account profile.”). Politely announce success; avoid duplicate announcements and success toasts for background reads.
- Both outcomes auto-dismiss after 4 seconds from visibility; pause on hover, keyboard focus or hidden browser tab. Every toast is dismissible. Show at most 3 on desktop/larger tablets or 2 on smaller screens. Combine repeated identical notices; replace oldest at capacity, protecting keyboard-focused toasts.
- Open: exact responsive threshold, placement, visuals, component/library, duplicate matching/reset timing and admission when focus protection prevents eviction. Do not violate focus protection or visible limit.
- App-scoped action feedback should survive navigation within the running app, not guarantee delivery after browser closure/reload. Coordinate eligible operations independently of page lifetime; rendering a toast provider alone is insufficient. Apply inline errors, field updates, form clearing and redirects only to current originating interactions. Leaving a page neither undoes a remote action nor proves cancellation. Guard against duplicate or previous-identity feedback; handle expected identity transitions explicitly. Preserve non-enumerating Auth wording and never include credentials/tokens. This direction does not authorize a store/provider in unrelated structural work.
- Field validation is accessible field-adjacent text on blur/submit, revalidation during correction, draft retention, first-invalid-field focus after submission and no color-only/duplicate toast feedback. Current profile editor uses aria-invalid/aria-describedby and stable accessible labels, custom validation instead of native popups. Native form constraints elsewhere remain unless separately reviewed.
- Retain detailed recovery inline in the affected form or section after toast expiry/eviction: response code, specific API error and meaningful retry/recovery; do not invent a response code for network failure. Preserve drafts and open editor near Save, offer Retry in failed list, correct invalid fields beside inputs. Exact clearing/presentation (proposed: until resolved while affected UI is present), typed error taxonomy and absent-response representation remain open; coordinate inline/toast announcements. Inline recovery is not another permanent notification stack.
- Confirm consequential operations in a modal with a safe, current consequence preview and explicit Continue/Cancel. Show mandatory versus optional effects separately, optional choices unselected; dismiss before submission is inert. Recheck changes in affected scope and refresh preview rather than act on stale permission/lifecycle facts. Prevent duplicate submissions, never present Cancel as undo of a submitted command, reconcile uncertain results before retry and show authoritative results instead of optimistic confirmation. Domain-specific block, archive, deactivation and queue-switch rules remain in their feature requirements.

## Shared presentation families

Choose by purpose. Line counts below are normal layout targets, not truncation limits. Parent owns external placement/gaps, visibility and domain state; presenters own their internal composition. These patterns supersede generic Callout proposals.

| Family | Contract and intentional variation |
| --- | --- |
| FilterChip | Filter button: 12px/1.6/500, pill, minimum 36px, 12px horizontal padding selected, 22px unselected (equal split of 20px checkmark allowance keeps width and centering stable). Groups wrap with 8px gap and accessible group label; 24px parent results separation. Dedicated default/hover/selected/selected-hover roles, visible checkmark, aria-pressed, native disabled and shared focus ring offset 4px. No invisible leading icon. Home is single selection; reselect retains it and All evenings resets. |
| PromotionalBanner | Compact locked-feature advertisement, optional decorative icon/one-row description, required one-row heading and unlock action, no eyebrow. Card surface/padding/radius without border, subsection heading, body description; local 18px gap, 7px description offset and 240px copy basis. Action moves below at narrow widths. Only compact approved; small/large variants future. No billing authorization. |
| FeaturedActivityCard | Event/table: required category Tag, one-row card heading, emphasized date and details-modal action below content; optional one-row description, separate metadata callout and artwork. Card outline/padding, action-footer separation, 35% right media becomes 130px below copy at ≤700px; local row rhythm and mask geometry. |
| HeroFeaturePanel | Feature shortcut in hero: optional decorative 38px circular icon, subsection heading, optional multiline prose and related action. Action-footer separation, local icon paint/10px spacing. Parent owns fit/divider; Meet & Play stacks at ≤950px. |
| InsightCard | Informational only. Required category icon in 63px sage circle, mood/idea eyebrow, one/two-line card heading and one/two-line description; no action slot. Card surface/outline/padding, 21px internal gap; wrap icon above text in narrow columns (fit is content-driven). |
| InsightsCarousel | Named region/slide, one supplied InsightCard at a time; parent controls selection. No auto-rotation. Empty renders nothing; no Previous/Next for single card; bounded shared Buttons and announced position for multiple. Account Profile's disabled outline See all insights remains visible: right at ≥720px available container width, next row beneath otherwise; 24px card/action and 12px navigation gaps. Community Profile remains independent. |
| GuidanceNote | Static succinct policy/rule suggestion, plain body and optional decorative first-line icon; no heading, eyebrow, live region or action. Transparent 1px dashed #cdd6bf border, 8px radius, 25px/35px insets (20px at ≤700px), 18px gap; preserve local treatment, left-aligned natural wrap. Shared-table etiquette belongs here. |
| Notice | Information-only contextual item, body text and subtle line border. Informational (context, unfinished-feature placeholder, calendar/private-address explanation): optional circle-info or contextual calendar/lock icon, omit slot when disabled. Positive: required circle-check. Pending: required static clock. Caution: required warning triangle. Other variant icons not substituted or omitted. 20px outline icon nonshrinking, first-line aligned with 10px gap, local 14px padding/17px block margin/6px corners; caller placement overrides may apply. Approved variant paints are in semantic tokens. Meaning survives absent color/icon; variant does not set announcement/expiry. |
| Tag | Noninteractive metadata span, optional decorative icon, wrap within parent. Default/peach/gold categorical paint, not severity, local horizontal padding/gap/corners/tracking. |
| Empty | Empty-state content with decorative leaf, card surface/radius, local 45px/25px padding and 20px outer margin (not a new scale), subsection/body typography. |
| ActivityCard | Whole-card native Button opening caller details, shared for events/tables; card heading, host body, schedule/location/footer metadata. Preserve status/seat labels, host and location privacy presentation, local shadows/lift, category and date-stamp artwork. Artwork 168px, ≥1600px 205px, ≤1200px 145px, ≤950px 175px, ≤700px 200px. Parent grid/filter separate. |
| ActivityDialog | Shared Modal shell; local 1.3fr/1fr grid/30px gap, at ≤700px single column, reservation first and media 180px. Preserve local meter/icon/art/chat and price type independently of body/heading tokens. Existing preview cancellation uses ghost appearance, not overridden danger paint. |
| Modal | Native dialog, sticky header, close control and scrolling; 560/950px caps with existing 30/35px viewport allowances, 90dvh and local 12px radius/shadow/blurred backdrop. Preserve keyboard/Escape/backdrop/callback semantics, focus restoration, content click behavior, and parent-controlled native cancel. Account profile pending save blocks dismissal/fields/submit; distinguish other dialogs' closure policies. |
| Tabs | Local selector controlled pressed Buttons; separate paints for inactive/selected label and selected underline (not metadata or navigation state). Preserve compact section-heading and Profile-specific variants, local 24/19/22px responsive gaps and labels; account navigation only reuses container. |
| Heading | Page title/eyebrow, optional description/action. Preserve 20px local internal gap, 31px desktop separation (open review) and 24px compact separation; compact action dimensions and tracking local. |

## Feature presentation refinements

- Signed-out account tabs show only their tab-specific sign-in message beneath shared heading/nav: “Sign in to review your activity feed.”, “Sign in to see your account.”, “Sign in to see your communities.”, “Sign in to manage your account settings.” During restoration show loading, no sample rows/settings; signed-in unfinished features use honest placeholders. Community preview remains separate.
- Real and sample CommunityCard share relationship eyebrow (Owned/Managed/Joined Community or Sample Community), community-name heading, pin plus nonempty city/state/country comma-joined, status (Active/Archived) · role (Owner/Staff/Member) and Explore community action. Owner takes precedence over active staff, then member. No slug/timezone or preview-description copy. Keep the documented prototype state (real disabled action, sample enabled preview link, Active · Member) until related feature delivery; do not generalize it into entitlement. Cards stack internally ≤700px. On larger widths Start New Community aligns to Explore card inset (card padding plus border), not a new shared role.
- Personal settings keep native checkbox role=switch and both preference sections behind one Save. Feature-local switch owns inherited track/thumb geometry and motion, not a universal Switch. Account Home retains welcome panel/three coming-soon cards and existing illustration/role distinctions; do not force them into unrelated shared families.
- Account profile keeps header Edit Profile and inline Edit beside About me; community profile has independent presentation with existing separate Edit placement. Preserve profile editor draft/error/focus rules above. General decorative exclusions use data-decorative rather than feature-specific typography overrides.
- Home calendar events wrap within columns, with locally scrolling 630px grid; weekly schedule has local 35px separation. Championship long names wrap, Discussion compact topic strip scrolls at ≤950px, marker buttons preserve accessible names if captions hidden. Existing two-line post previews remain intentionally brief. Native forms retain constraints and separate feedback; Create Community focuses rendered form-level error including repeated same-message errors while preserving native first-invalid focus; Auth shell wraps uninterrupted error text.
- Retain original artwork palettes, botanical clipping, Avatar circular identity tones, local shell-brand/motto typography and status/decorative paint. Do not treat them as content heading, metadata or semantic feedback merely by matching values.
