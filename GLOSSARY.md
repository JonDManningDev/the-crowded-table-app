# The Crowded Table glossary

Shared application-wide domain language. Feature requirements and entitlements live in [product documentation](docs/product/vision.md) and [shared authorization](docs/product/authorization.md).

## Identity, communities and audiences

**Global user account**: The stable application identity associated with one Auth identity, independent of communities, profiles or staff assignments. _Avoid_: Member account when referring to global identity.

**Community**: An independently operated gaming group on the platform (tenant in technical usage). Its owner is distinct from the platform operator.

**Community account**: A person's association with one specific community, separate from their global user account. Having a community account does not by itself mean the person is in good standing.

**Standing**: The community account's current relationship state: pending, approved, suspended or inactive.

**Good standing**: Having approved or suspended standing. Suspension retains this audience classification while limiting particular actions.

**Community member in good standing**: A person with approved or suspended standing in the community being viewed.

**Non-member**: A viewer outside a community's good-standing audience, including a signed-out visitor, a person without a community account, or a person with pending or inactive standing. A non-member may still have a community account and separately authorized access to their own records.

**Community-public**: The good-standing audience of an active community, subject to the particular action and lifecycle restrictions. This does not mean accessible to non-members or to the anonymous web.

**Global profile**: The user's optional general introduction, independent of a community.

**Community profile**: A user's independently curated introduction associated with one community account, not a filtered copy of the global profile.

**Discovery**: Ordinary authenticated search/browsing of global profiles. Distinct from opening a known profile in an independently authorized context.

**Staff assignment**: A community-scoped management relationship with role and permissions, separate from community participation and effective only when its eligibility conditions hold.

**Owner**: The person with the ownership relationship to one community, not the platform operator.

**Disciplinary restriction**: An unresolved community-scoped restriction on a user's main identity, distinct from the account's standing and its historical discipline records.

**Block**: A directed personal restriction keyed to another global account, with bilateral effects on specified interactions and profile details. Distinct from community discipline.

**Private label**: A recognition aid attached by one user to another stable global account and visible only to its author.

**Historical recognition**: Recognizing a person within a readable past interaction without requiring the person's current full profile.

## Activities and participation

**Activity**: An event or table.

**Event**: A gathering with its own registration and potentially associated tables.

**Table**: A seat-limited gathering for a particular game or activity, standalone or associated with an event. A seat is distinct from event registration.

**Official activity**: An event or table officially sponsored by the community.

**Unofficial activity**: An event or table hosted by a community member without official community sponsorship.

**Open activity**: An activity whose admission rules permit eligible authenticated non-members to participate, subject to resource-specific admission and other applicable gates, independent of official sponsorship or anonymous visibility. _Avoid_: Public activity when referring to non-member admission.

**Private activity**: A gathering whose audience/admission depends on an authorized resource relationship rather than general community membership.

**Booking account / guest sponsor**: The account responsible for a booking for itself and/or guests; need not attend.

**Guest**: An attendee represented by their own participation record without acquiring an app or community account through attendance.

**Registration / participation**: A per-person event registration or table seat record. A group request collects individual records under one booker; a request or booking does not prove actual attendance.

**Waitlist**: Queued requests not yet confirmed into available capacity.

**Host / organizer**: A resource-specific hosting or organizing relationship, not a community-wide staff role.

**Public location summary**: Safe location identity or general area distinct from restricted precise private address/directions.

**Cancellation**: Ending a planned resource while retaining its record, participation and attributable lifecycle history.

**Archival**: A lifecycle state retaining records with narrower access, not deletion or automatic re-opening on community restoration.

## Communication and competition

**Activity chat**: A conversation attached to a specific event or table, distinct from community Discussion and direct messages.

**Community direct message (DM)**: A community-scoped conversation between participants, initially one-to-one, distinct from future global messaging.

**Personal message hiding**: A reader's private visibility preference for a chat message; distinct from shared moderation and sender withdrawal.

**Report**: A submitted concern with selected evidence and its own review/resolution lifecycle, separate from discipline or audit history.

**Casual matchmaking**: Connecting prospective fellow players for play, distinct from competitive opponent assignment.

**Competition entry**: A person's commitment to a competition, distinct from ordinary activity reservations and result submissions.

**Championship**: The recurring featured-game competition with qualifying play and a Final Table.

**Final Table**: The concluding competitive stage of a championship, distinct from ordinary table admission.

**Confirmed result**: A result version accepted through the required independent confirmation process, distinct from a submitted or disputed result.

**Standing (competition)**: Ranking derived from applicable confirmed results and rules. _Avoid_: Using this sense without competition context when referring to a community account's standing.
