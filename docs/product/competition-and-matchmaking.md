# Competition and matchmaking

This reference preserves accepted intended behavior for competition and casual matchmaking, including app-wide and community-specific features. Persistent domain implementation is deferred; current Championship and Meet Someone New simulations are not product authority. Membership/payments remain deferred. See [activity participation](activities-and-participation.md) for regular events/tables and [current status](../status.md) for implementation evidence.

## Activity scope, consent and identity

Community matchmaking and competition use community accounts and their curated profiles. The Championship community section requires good standing; action eligibility remains independently defined. Neither community participation nor a community result grants global-profile inspection or depends on the global matchmaking preference.

Global matchmaking and app-wide competition share the account preference `enable_matchmaking` (default true). Do not add a separate competition flag. It is independent of global searchability and community sharing; enabling it makes interactions possible under their rules, not automatic entry, matching, general listing of opted-in people or access to account settings.

Disabling it stops new global matching and new global competition entry. Consistently revoke outstanding find-match requests and suggestions not mutually accepted. Retain matches accepted by both people and existing app-wide competition entries until manually cancelled/withdrawn through their respective operations; allow their independently authorized ongoing operations. Coordinate consent changes and match acceptance to distinguish pending work from committed matches. No automatic cancellation, forfeit or result change. Community-scoped commitments and eligibility are independent.

Authenticated users may inspect global profiles encountered in authorized global activity contexts, including prospective matches, competition registrations and permitted spectator contexts. Retained matches/competition entries remain potential authorized profile entry points after opt-out. This grants neither raw settings nor unrelated affiliations; anonymous viewers never receive full profiles. Apply [account/profile audiences](accounts-and-profiles.md) and [shared authorization](authorization.md), including mutual full-profile denial even within competitions. Authorized necessary pairing/result identity is a separate projection; historical recognition, including the viewer's private label, persists only within independently readable history, with no current-profile bypass. Exact identity fields and new history audiences need design.

## Casual matchmaking

Meet Someone New collects availability, interests, preferred games and experience to help people play with new people. The initial candidate is manual/admin-assisted matchmaking; automated matching is later. Confirm launch inclusion and who may operate the manual workflow. Tenant-scoped matchmaking requests (availability/preferences, status, assigned admin, suggested table) are a candidate structure, not a selected schema. App-wide matching/hosting needs its own design, not a widening of community events or communication.

Bilateral blocks exclude the pair from new casual matches and direct invitations, but not unrelated users or ordinary community/shared-resource joining. Apply [activity participation](activities-and-participation.md) host/participant private-resource restrictions, mandatory upcoming private effects, guest independence and in-progress protections once an actual resource relationship exists. Do not cancel all shared casual arrangements automatically. Define how existing accepted casual matches map to resources and co-host relationships before implementing consequences; no unstated match cancellation protocol.

## Championship and competitive participation

The monthly featured-game championship is a major MVP pillar, pending separate domain review: a featured board game each month, qualifying play across the month at agreed locations, then **The Final Table** at the official home/base. Include featured game, dates, registration window, rules, leaderboard, past champions, final date/time, finalists, prize and result. A distinct official final activity can link to the competition; ordinary activity/location admission still applies.

Qualifying matches may occur anywhere without an associated Meet & Play table. Competition admission and entry/result operations are distinct from table/seat and private-community-network access. Non-community entrants must be able to submit and confirm their competition results through an independently authorized competition path, without granting general restricted Championship section access or automatic community accounts. Exact entrant/guest eligibility and UI remain open. No paid-member/price prerequisite.

Competitive play is required both app-wide and within communities. A block affects communication only with respect to competitive participation: no automatic opponent exclusion, pairing/entry cancellation, withdrawal, forfeit, or changes to results/standings. Do not reuse regular-table automatic block-removal logic on competitive commitments even when linked to a table. Maintain communication restrictions and mutual full-profile denial. Withdrawal, forfeit and other competitive changes are explicit manual actions under competition rules. Actual communication channels, authority and protocol remain to design; follow [communication requirements](communication-and-moderation.md).

## Result protocol, standings and recognition

1. Eligible match participant submits results with eligible participants, scores/placements, winner, played date, optional notes and applicable rules version.
2. Another eligible participant independently confirms or disputes the exact result version. The submitter cannot satisfy independent confirmation; larger quorum/deadline remains open.
3. Only confirmed, current, nonvoid versions count toward standings. A dispute removes the result from counted standings until resolved.
4. Authorized administrators can correct, void and adjudicate disputes; corrections create new versions and invalidate earlier confirmations. Preserve history and trusted attribution.
5. Recalculate standings deterministically. Standings are derived from applicable rules and counted results, or maintained as a rebuildable projection; never client-editable.
6. Explicit authorized finalization selects finalists and records final result/awards. Winner achievements are permanent except authorized correction, with an audit trail and history of past champions.

Scoring varies by game. Use versioned, validated parameters rather than arbitrary user-provided executable scoring code or one formula distributed through UI and queries. Freeze the effective rules version for an accepted result; changing rules needs an explicit version/recalculation policy. Support potential placement/participation points, match/counting limits, raw-score tiebreaks, win percentage and finalist count. Select a simple first ruleset before implementation.

### Meaningful data-model intent (proposed physical shape)

- Championship, immutable versioned rules and unique eligible entry per person/competition. Entry state/admission basis separate from match and confirmation status. No commercial clearance in initial scope.
- Matches may reference a related activity but do not require one. Result versions retain submitter, notes, rules version and pending/confirmed/disputed/void state. Participant records reference eligible entries with score/placement/winner; confirmation records unique by version and independent participant.
- Finals/finalists link competition, optional official activity, finalist entries and final result/prize; achievements unique by competition/person/kind with award evidence. Correct explicitly rather than erase history.
- Community data respects community/entry relationships; app-wide data requires a separate package with actual authorized match/competition records and contextual global-profile checks (not a hypothetical profile grant before the records exist). Exact schema, state names and authorization fields await feature design.

## Unresolved design before delivery

- First championship scoring formula, min/max matches, repeated opponents, quorum/deadline, dispute/reopening and tie handling, counting limits, finalist count, correction/finalization authority and rules version change policy.
- Public identity/result audiences, safe pairing/result/profile-context field projections, non-community entrants and guests arranging qualifying matches outside Meet & Play, spectator and retention/history rules. No wider private directory grant.
- Manual matchmaking launch/operator authority; global matching viewers and response fields, request/suggestion/acceptance states, concurrent opt-out/acceptance, casual resource/co-host mapping; separate global hosting and communication resource design.
- Competitive communication channels and manual withdrawal/forfeit mechanics; authorized competitive identity fields (mutual full-profile denial and communication-only block effect are settled).
