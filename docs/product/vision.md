# Product vision and scope

**The Crowded Table helps people find others to play with, create and manage their own gaming communities, and build relationships that continue outside the app.** Never wonder who you're going to play with next.

The platform operator is independent of each community's owner. One user can participate in multiple communities; community membership, staff authority, personal account identity and independently curated profiles are distinct. An account can maintain a global introduction without joining a community. Community-agnostic hosting and matchmaking are future directions requiring their own audience and interaction design, not an expansion of existing community resources.

The initial sample community is The Crowded Table in Tegucigalpa, not a platform-wide default: build the community first and give it a physical home later. Gatherings can take place at homes, cafés or other agreed locations. A permanent café is a long-term aspiration, not a launch dependency.

## Experience

The brand is **The Crowded Table — Games • People • Belonging**. The experience should feel warm, cozy, human, intimate, welcoming and slightly editorial, like a beautiful community club. Supporting language: “Different games. Same table.”, “Good games bring good people together.”, “Play. Meet. Belong.” and “You already have the games. We'll help you find the people.”

Design mobile-first for a web/PWA experience with accessible desktop use, not native launch apps. Warm cream, forest green, sage, muted peach/rust/terracotta, natural wood, botanical/game illustrations, rounded cards, serif headlines, clean sans-serif text and generous whitespace express the direction; approved presentation and token decisions belong to the [UI guide](../design/ui.md) and [design tokens](../design/design-tokens.md), not this palette description. Avoid neon/esports, corporate SaaS and childish presentation.

## MVP and later scope

| Domain | Intended MVP | Owner |
| --- | --- | --- |
| Accounts and profiles | Verified global identity, self-management, independent curated community profiles, privacy settings, recognition and blocking, authorized personal feed/history | [Accounts and profiles](accounts-and-profiles.md), [shared authorization](authorization.md) |
| Communities | Independent community creation, entry/approval/return and standing, official Home, scoped membership and accountable staff management | [Communities](communities.md) |
| Activities | Official events and user-hosted tables, list/calendar, group/per-person and guest bookings, automatic/manual confirmation, waitlists, location privacy, cancellation/archive | [Activities and participation](activities-and-participation.md) |
| Communication and trust | Event/table chat, same-community DMs, reporting, moderation/discipline, minimal Discussion, directory and in-app notifications | [Communication and moderation](communication-and-moderation.md), [communities](communities.md) |
| Competition and matching | Monthly Championship with featured game, qualifying results, standings and Final Table; initial manual matchmaking candidate (confirm launch inclusion) | [Competition and matchmaking](competition-and-matchmaking.md) |

Accepted but deferred requirements remain intended behavior; delivery status and implementation evidence belong to [status](../status.md). Do not shrink the MVP by relabeling Championship, Discussion, event/table chat, same-community DMs or waitlists as later work merely for delivery convenience. Public About, real open admission/participant chat, personal activity History and broader matchmaking/hosting are accepted directions; their detailed gates/UI remain with their owning features. Automated matchmaking, game recommendations beyond initial discussion topics, Local Spots, and broader trust tooling are later work.

Outside MVP: game catalog/library/inventory, café menu/food ordering/POS/retail, employee scheduling, commercial venue management, public social network, followers or person ratings, AI recommendations, native mobile apps, complex Discord integrations, cross-community DMs, physical membership cards and QR passes.

### Commercial deferral

Paid memberships and payments are among the last features to design and implement. Until then the product acts as if they do not exist: no pricing/checkout/payment simulation, manual verification, paid-benefit entitlement or membership-status gates. Community accounts, standing, capacity and resource permission remain necessary. The legacy mock commercial UI was deliberately retained in narrowly scoped appearance-preserving checkpoints; it is not intended product behavior. Premium features may remain explicitly nonfunctional placeholders.

At the eventual commercial stage, membership entitlement and payment records remain distinct concepts. Entitlement states/dates/lapse effects, pricing, collection, verification, holds, cancellation and refunds require a separate decision. Original Tegucigalpa L300/month, L125 drop-in and illustrative L200 competition entry are hypotheses, not approved prices or current configuration.

## Navigation and scope

Community navigation belongs to the community being browsed. Its five established destinations are **Community Home, Meet & Play, Championship, Discussion, Profile**. Add a public About destination describing and advertising that community; its placement remains open. Community Home showcases official activity content only, including an official-events page within Home, not a sixth event tab or a member-table feed. Compose Community Home with a brand/location header, warm hero, personalized welcome or joining/standing information, about three upcoming official events and a small seasonal highlight. A member welcome area may link to My Tables without embedding a private-table feed. Avoid duplicate Championship or redundant Our Game Nights top shortcuts. Keep navigation to activities, communities and the global account accessible on mobile. The sidebar's community identity area is name, subtitle, location, community navigation, motto; its lower account area represents the actual global account, never a sample community profile.

The personal area is **My Account**, with **Home, Profile, Communities, Settings** in that order at /account/home, /account/profile, /account/communities and /account/settings. Both / and /account replace-redirect to personal Home. Successful sign-in, confirmed signup and completed password recovery return there. The My Account link stays active across those destinations; breadcrumbs use My Account and the complete destination label even at mobile widths. Premium Features remains separate. These labels supersede the older My Home/My Communities separate labels and Overview destination. Planned History placement is not yet settled. The global account area uses the actual saved display name, neutral fallback if not set, first-character badge and one-line ellipsis; Sign Out is opposite the breadcrumb. Start New Community belongs to the consolidated Communities area. See [accounts and profiles](accounts-and-profiles.md) for personal Home feed, profile and account workflows.

A signed-in user may associate with many communities; no launch community switcher is required. Account Home aggregates only the caller's independently authorized source content, including eligible announcements, discussions, RSVPs and eventual interest/tag/history-based suggestions. Inclusion in a feed or a relationship card is not authorization to open a different scope or reveal a private address. Home feed ranking, complete Communities UI and History design remain open. For section visibility/joining and independent activity admission, follow [shared authorization](authorization.md) and [communities](communities.md).

## Validate the product

The current goal is to help people reliably find new co-players. Watch whether people independently create gatherings, fill seats, meet new people and return. Candidate north-star metric: distinct people actually playing together, grounded in verified attendance rather than reservations. Later metrics may include attendance, table creation/fill, waitlist demand, no-shows, repeat play, competition engagement and, at commercial stage only, active paying members, revenue, churn, retention and conversion. Do not publish people ratings or popularity rankings. Willingness-to-pay experiments await the commercial stage.

The initial Tegucigalpa programming examples (Tuesday Learn & Play, Thursday Special Game Night, usually 7:30–10:30 PM, about ten people at the founder's home, teaching nights/RPG/social/deduction/cooperative/seasonal games) are illustrative; organizers choose real capacity, locations and timing. See the activity and competition documents for requirements, not a live calendar.

Before a public launch, decide age/eligibility and community standards, language/localization, supported devices, production operations and retention/deletion policy. Age requirements remain open; do not invent a threshold. Initial Auth emails are English; localization follows later. Technical release readiness is separate from intended feature scope. Resolve each domain's remaining questions before dependent implementation.
