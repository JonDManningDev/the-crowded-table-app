# Communication and moderation

This reference owns the intended communication, notifications, moderation and reporting behavior. Event/table chat, same-community direct messages (DMs) with report/block controls, minimal Discussion and in-app notifications belong to MVP. Real messaging, Discussion, activity admission/chat and the personal History destination still require feature implementation; mock previews are not persistent features. See [current status](../status.md) for implementation evidence.

Apply [community standing and staff entitlements](communities.md), [activity participation and lifecycle](activities-and-participation.md), [account and profile preferences](accounts-and-profiles.md) and [shared authorization and privacy](authorization.md) independently. Community-public means good-standing community members, not anonymous-web access. Ordinary reading, sending, personal hiding, shared moderation, discipline, report handling and administrative audit access are different entitlements. A relationship, link, role, notification or history grant proves only its own audience.

## Activity chat

Events and tables each have their own durable chat and lifecycle, with matching functionality. Event chat exists even with no tables. During active participation:

- Approved event registrants and organizers have event-scoped chat access; independently authorized confirmed table participants and hosts have table-scoped access. Event registration does not require a table seat or confer every child-table chat. Pending or queued reservations, an invitation alone, public activity visibility and guest sponsorship without the booker's own qualifying participation do not grant active participant chat.
- Active approved community members send under ordinary resource and sender rules. Suspended members retain otherwise authorized reads, not a general new-send privilege: their private activity eligibility is not a chat exception.
- Authenticated non-members admitted to an official open activity receive that activity's participant-authorized chat, including permitted sends, without a community account. They gain neither Discussion nor unrelated chat. No generic public-chat visibility flag or non-member chat browsing remains.
- Effective same-community staff with the matching activity-management or broad moderation entitlement have scoped moderation reads for community-public chats; the private-view entitlement authorizes private event/table oversight reads without participation but gives no posting, private-address, editing or moderation override. Staff acting as an independently eligible participant/organizer use that separate relationship.

Cancellation closes sends immediately: event cancellation also closes affected child-table chats, but table cancellation closes only its own. Archival is read-only. After normal completion, sends remain available for 24 hours, subject to existing sender/resource checks and any earlier cancellation/archive closure. Closing writes does not expire eligible reads. Specify the trusted completion timestamp/source, treatment of completion changes and corresponding send-window validation before implementation.

Cancelled and archived chat history remains readable indefinitely by the resource's entitled historical users (registration/participation in **any** retained status, including guest bookers), organizers and authorized staff. Invitation alone does not qualify for archived private history. Match each chat to its actual event/table; neither history nor moderation grants actual participation or exact addresses. Inactivity/removal ends ordinary active participant-chat access but preserves the qualifying cancelled/archived history. Whole-community archival ends new messages and ordinary community access while preserving these independently authorized reads. Do not erase history or expose unrelated child chats because the parent is cancelled/archived.

## Direct messages

### Audience, consent and identity

Initial DMs are one-to-one within one community. Both endpoints must have active approved or suspended community accounts in the same active community for new conversations and sends/receives. Global accounts, staff assignments, ownership alone and guest attendance are insufficient. No cross-community conversation, guest identity or ordinary staff/owner DM inspection. Both endpoints need current eligibility; suspension preserves participation in one's own DMs but not shared posting.

- Recipient-owned community preference allow_direct_messages defaults true. False stops incoming sends, including existing threads, but does not erase history or independently prevent outgoing messages to a consenting recipient. The separate private-invitation preference and future global messaging preference have distinct scopes; see [account preferences](accounts-and-profiles.md). No discovery/sharing flag serves as contact consent.
- A block in either direction prevents DM creation/new sends between the two main accounts across every shared community, including staff/owners. Neither block nor opt-out erases authorized history. Omit the pair from each other's recipient selectors and enforce denial independently of those selectors. Use an authorized community-account recipient projection, not unrestricted people/profile search; show unavailable sending without disclosing another user's block list or disciplinary reason. Follow [shared block and recognition rules](authorization.md) for other interactions.
- One continuing thread per unordered pair of main account identities per community. Reuse regardless of initiator, personal archive, block/unblock, logout or rejoin, subject to current read/send eligibility. Different communities keep distinct histories. Concurrent authorized creation must not create duplicate threads. Accept one recipient and derive the sender from authentication; the one-to-one feature limit belongs in the UI and trusted application operations, not fixed-pair/kind fields or a database two-participant constraint. Preserve general conversation/participant identity for later groups.

Ordinary reads are conversation-participant-only. Inactive/removed participants retain their own thread read-only; pending status creates no new historical entitlement. Community archival preserves participant-only read-only DM history and authorized reporting separately from the non-owner archived-profile restriction. A planned authenticated personal History destination must keep own community DM history and individually authorized activity links accessible without reopening community sections. Exact History UI and remaining resource entitlements are deferred. Gathering cancellation/archive does not affect a DM thread.

### Content and future scope

Plain text initially; no attachments, ordinary sender editing/deletion, typing indicators or shared read receipts. Personal inbox archival affects only the caller's view; it does not delete another participant's conversation. Keep private unread state. Ordinary DM history has **no automatic expiry**: monitor usage and configure budget thresholds before production; alerts prompt operational review, not age-based purging. Permanent report evidence is an independent obligation.

Group DMs are a later requirement; preserve existing conversation/message identities. Before implementation agree group creation/identity/reuse, join/leave/rejoin, roles, invitation/consent, access to earlier history and send eligibility when a member is suspended, opted out or blocked. Creating a separate group rather than exposing earlier one-to-one history is a recommendation, not accepted policy. Future community-specific conversation requests require approval before first contact when the sender has no qualifying prior DM history with that recipient in that community; define qualifying history, group history, repeat requests and revocation then. History elsewhere does not bypass approval. No request approval in initial DMs. Exact timing of missing-thread creation (opening a conversation versus only first successful send, the latter recommended) remains open.

### Message limits and delivery

The following limits apply to DM, event and table composers:

- At most 5,000 characters, with line breaks allowed. Reject empty/whitespace-only and overlength text, explain the failure and retain drafts without truncation. Consistent Unicode code-point measurement is recommended; finalize before implementation and use the same convention for report-gap lengths.
- At most 30 sends/minute per main account combined across communities/chat types and 10 new DM recipients/hour. Enforce via trusted shared, retry-safe accounting; changing communities/devices does not reset either budget. Explain rate denial and preserve draft/retry identity. Rolling server-time windows, counting committed messages once (not failed/denied sends), and charging distinct previously uncontacted main-account recipients on first successful send across communities are implementation recommendations. Define exact new-recipient accounting separately from future community-specific request approval. Never expose cross-community contact metadata.
- Persist messages before delivery; order/deduplicate retries and preserve drafts on failure. Authorized paginated history, reconciliation on reconnect and pending/failed send feedback are intended; exact delivery transport is not a settled requirement (Realtime was proposed). Recheck authorization on subsequent reads, refresh/navigation and deliveries under shared privacy rules.

## Chat visibility and withdrawal

For DMs, events and tables, authorized readers may use **Hide for me / Unhide for me**, including with retained read-only history. Only the viewer's personal preference changes. Staff participants have the same own-view controls, never control another person's preferences.

Shared **Hide for everyone / Unhide for everyone** in event/table chats requires a community-public chat and effective staff of that community with either can_moderate_all_chats or the actual resource's matching can_manage_community_activities (unofficial) / can_manage_official_activities (official). Attached tables inherit the event's official/unofficial classification, not its audience. Organizer status, private-view entitlement, report handling and participation alone are insufficient. Moderation of retained community-public event/table chats may continue for independently eligible staff after cancellation/archive without reopening sends. Shared unhide leaves personal hides intact.

Private event/table chats and DMs have personal controls only; even owners and staff with combined grants cannot change shared visibility or obtain an exceptional moderator view. The permitted private-chat oversight reader has ordinary personal controls, not a shared moderation grant.

All authorized chat readers can expand hidden messages, even moderator-hidden community-public messages, without changing personal/shared state. This replaces moderator-only body previews. Supply the hidden state and require current exact-message authorization for expansion; do not leak hidden text through previews, quotes or notifications. The original text, authorship, order, history and report evidence remain intact. Distinguish expansion from unhide, and from Discussion withdrawal below.

Full sender withdrawal is conditional: implement only if reliable evidence establishes that no other participant has viewed the message, and read/withdraw races can be safely resolved. Ordinary unread markers alone are not sufficient. Define view evidence, including any relevant public/anonymous reads if ever applicable, method of checking concurrent reads, feature-specific eligibility and payload behavior before offering it. Permanent report snapshots must survive. This is not general deletion, ordinary sender editing or public receipts.

**Open moderation boundary:** the broad flag authorizes all non-private community chats, while the settled activity-chat shared moderation contract specifies community-public chats. Later open official admission added participant-scoped chat for non-members but did not explicitly define the moderation audience for that open-activity chat. Resolve this relationship before implementing it; open admission alone is not a new staff access grant.

## Discussion

Minimal topics/posts/replies are MVP; good standing is required to browse Discussion, with non-members directed to joining/status rather than a general public-chat view. The separately governed member/public directory grants no messaging or profile access and its eventual placement is deferred. Recommendations can begin as topics; Local Spots is later. Do not infer features from sample tabs. Keep community discussion/announcement feed items subject to the source audience even when surfaced in personal My Home.

- Eligible authors may edit their own posts and withdraw their posts/replies. Withdrawal preserves the record/thread and independently authored replies; replace the withdrawn message with a generic removal placeholder. Ordinary readers cannot expand that placeholder to recover the original. Preserve evidence; no physical deletion.
- Suspended authors cannot post or edit earlier Discussion posts. No separate read-only author-withdrawal exception has been specified.
- Effective same-community staff with can_moderate_all_chats may shared-hide/unhide, inspect moderator-hidden content, lock and move threads. Staff must not rewrite others' messages; moderator-hidden content and author withdrawal are distinct. Permission to inspect moderator-hidden content does not imply an override of withdrawal. Do not transplant expandable-chat behavior here.
- A personal block does not erase ordinarily visible shared content, replies or author cards; keep their ordinary audience and moderation boundaries under [shared authorization](authorization.md). Do not show public popularity rankings, follower counts or star ratings of people.

Before implementation define edit/revision history, lock effects, move destinations, author-withdrawal edge cases and additional trust/report interactions. None of these open questions suspends the settled author/moderator rules.

## Reports, evidence and discipline

DM report/block controls are initial scope. Authenticated users may report messages they are still authorized to read, including inactive/removed and archived-community retained history. This is a separate action from sending, does not regain participation and requires authorization to the exact source message. Define reporting scope beyond established message reporting (other resource/report types and fuller trust toolkit); a generic report target is not an access path.

### Selected DM evidence

The reporter selects individual readable messages within their own authorized conversation. Capture selected original bodies, trusted sender identity/order, and actual omitted-message count for the gaps **between consecutive selections**, with the sender identity and character length of each omitted message. No omitted body, unrestricted conversation read or additional message entitlement through IDs/joins. A single selected message supplies no between-selection gap; nothing before/after the selected intervals or sent after the report snapshot is included. Personal/shared hiding does not alter this evidence.

Support a clear selection/evidence preview and mark gaps/snapshot boundaries; reviewers can see safe sender identity without global profile or unrelated affiliation disclosure. Compute evidence from a consistent trusted source snapshot, not reporter-supplied bodies, gap entries or sequence subtraction. Validate at least one selected readable message; order/deduplicate selections. Evidence, including selected text, gap metadata, reason, lifecycle attribution and resolution notes, is permanently retained independently of ordinary conversation history. Hiding, withdrawal, editing, staff grant loss or account/community lifecycle cannot remove it. No evidence rewrite or purge.

### Access and report lifecycle

| Actor | Entitlement |
| --- | --- |
| Authenticated submitter | Own reports, evidence, status and resolution notes, including authorized retained history. No staff actions from submitter ownership. |
| Effective same-community staff with can_discipline_users | Authorized report lists/details/evidence; manual acknowledgment and resolution; separately authorized community discipline. No conversation membership required to review selected evidence. |
| Reported user, other participants, unrelated staff | Involvement or title alone grants no report access. Private-view, activity-management, broad moderation or audit entitlements alone grant no report access. |

Lifecycle is **Submitted → Under review → Resolved**. Submission starts Submitted with trusted source/actor/time. **Acknowledge Report** manually changes Submitted to Under review, recording actor/time and communicating that staff have seen it; simply opening a report does not acknowledge it. **Close Report** manually changes Under review to Resolved with required nonblank resolution notes and trusted resolving actor/time. Different eligible staff may perform these actions. Show server-confirmed state and attribution; preserve drafted notes if closure fails. Recheck status/authority on retry or concurrent action and never overwrite completed resolution. Keep resolved records findable via status filters; resolution neither deletes nor expires evidence. Resolution notes are submitter-readable, not an inferred private staff-note channel. Additional transitions/reopening/editing resolution require a decision.

### Community discipline is separate

can_discipline_users combines report handling and user discipline; no separate report-handler flag. Reports are normal workflow, not mandatory steps: authorized staff may act directly, and closing a report does not automatically impose a sanction. Direct discipline does not manufacture, acknowledge or resolve reports. Optional linkage to the originating report remains implementation design.

Apply the [community discipline, clearance, assignment and audit rules](communities.md): same-community scope, stable main-account target across rejoin, owner protection, combined user/staff discipline for active/paused staff targets, structured actions/reasons/resolutions and trusted attribution. Use the accepted community standing/resource consequences in [activities and participation](activities-and-participation.md); do not invent automatic sanctions or changes to unaffected/in-progress activities. Keep disciplinary records and account/staff administrative audit categories distinct from report notes/evidence. Report handling, operational discipline and audit inspection cannot substitute for each other. Moderation does not confer discipline or staff delegation. Age policy, community standards acceptance (proposed launch safeguard), broader trust tooling and remaining discipline/communication edge cases require their own decisions; no public no-show/person score.

## Notifications

Notifications belong to their recipient. Use safe content and independently authorized links rather than embedding private details, addresses or message previews. Only show recipient-owned inbox/read state; administrative audits and worker delivery state are not a user's inbox. Initial channel is in-app, with email and device push open decisions. Use durable deduplication and retries with committed domain outcomes; delivery failures do not undo valid decisions or fabricate delivery success.

### Reservation and activity decisions

Promptly notify the booking account about requests, automatic confirmations, manual approvals/rejections and issue notices. Rejection includes decision timestamp, rejecting actor's safe display identity and optional reason. Manager issue notice leaves the request queued with no automatic DM, response deadline or subsequent rejection. Commit decision history and in-app outcome together and deliver only committed decisions. No seat-offer/claim-expiry notification or expiry worker in the current scope.

For cancellation of an event or table, notify:

- Queued/confirmed account holders and guest bookers (never deliver to guests directly), organizers/affected child-table hosts, and recipients of pending actionable invitations.
- Not solely withdrawn/cancelled/rejected historical rows, declined/revoked/expired invitations or unrelated staff; a separate qualifying role may still apply.

For event cancellation, aggregate eligible event/child bookings, guest rows, organizers/hosts and invitees into one notice per global user keyed by the parent cancellation. Summarize the recipient's affected tables/bookings and party size. A separate table cancellation has its own identity; retries do not create duplicate entries. A qualifying cancelling actor receives the same deduplicated inbox entry as any recipient, plus ordinary action feedback.

Notice includes community, gathering title and scheduled time, cancelled status, cancellation timestamp, cancelling user's safe identity, optional reason, safe personal booking summary and authorized details link. Exclude addresses, previews, other users' guest lists and disciplinary details. Preserve actor attribution as a snapshot; notification workers do not replace the actor.

No notice solely for archival. Retain cancellation notices, even for invitation-only recipients; reauthorize historical details/chat independently when opened. A retained notice is not history eligibility. Suppress obsolete reminders and retry delivery durably without duplication. Concurrent booking/cancellation must agree: a qualifying booking committed before cancellation is notified; a subsequent one is denied, with no missed or phantom alerts.

### DM alerts and mute

DM in-app notifications are enabled by default and contain community, sender, unread count and conversation link, **never message text**. Coalesce to at most one active unread notice per recipient/conversation; new messages update that notice. Avoid an extra alert only when the focused conversation actually displays the new message. A background tab, opening a thread, or viewing older history is not automatically a read. Keep the recipient's actual displayed/read state private; no shared receipts.

Mute is private, per user and community conversation, lasting until manually changed. It suppresses that thread's inbox entries, toasts, sounds and main notification-badge contribution, but keeps message delivery/history and conversation-list unread indicators. It does not disclose mute state, affect other threads/communities, change consent or block/hide preferences, or suppress unrelated cancellation/report notices. Unmute resumes subsequent alerts without replaying old messages or reviving stale queued alerts. Reconcile sends, read/mute changes, retries and multiple devices against current state, not obsolete delivery work. A later eligible message may show current unread count without a backlog burst. Timed mutes are deferred.

## Verification boundaries

For future implementation, verify each allowed action with nearest denial and current authoritative identity/tenant/resource/participant/lifecycle checks, including list/detail/source-ID and delivery paths. Exercise participant versus staff/private-view/read-only/non-member audiences; suspension, opt-out/block and rejoin; same-thread creation and retry/rate limits; event versus child chat; completion/cancellation/archive; distinct hide/withdraw/expand states; report snapshot/gap metadata and role/lifecycle checks; notification recipient deduplication, mute/reconnect and stale/concurrent transitions. Check that previews, links and retained history cannot leak protected profiles, omitted bodies, unrelated conversations or addresses. Follow [authorization and audit architecture](../architecture/authorization-and-audit.md) and [verification](../operations/verification.md). The exact completion time, future group and request flows, open-chat moderation scope, unseen withdrawal and Discussion revision/lock/move rules must be settled before dependent implementation.
