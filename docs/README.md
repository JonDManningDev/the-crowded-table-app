# The Crowded Table — documentation

Use [AGENTS.md](../AGENTS.md) for task-triggered reading. The [glossary](../GLOSSARY.md) owns application-wide domain vocabulary; [current status](status.md) owns implementation, verification and deployment evidence, including limits and pending work.

## Product

These references own intended behavior, including accepted future requirements and open business questions beside the affected rules.

| Reference | Ownership |
| --- | --- |
| [Vision and scope](product/vision.md) | Product direction, MVP/deferred scope, navigation and validation |
| [Accounts and profiles](product/accounts-and-profiles.md) | Global/community identity, profiles, sharing, preferences and account lifecycle |
| [Communities](product/communities.md) | Community visibility, standing, membership, staff, configuration and administrative audit |
| [Activities and participation](product/activities-and-participation.md) | Events, tables, admission, booking/guests, invitations, location and lifecycle |
| [Communication and moderation](product/communication-and-moderation.md) | Chats, DMs, discussion, reports, discipline and notifications |
| [Competition and matchmaking](product/competition-and-matchmaking.md) | Matching, consent, competitive entry, Championship, results and standings |
| [Shared authorization](product/authorization.md) | Cross-domain access, privacy, blocks, consent, revocation and historical recognition |

## Architecture

These references own approved engineering conventions, constraints and meaningful exceptions. Source/configuration owns actual inventories.

| Reference | Ownership |
| --- | --- |
| [System](architecture/system.md) | System/workspace boundaries, platform responsibilities and development compatibility |
| [HTTP API](architecture/http-api.md) | Features, file responsibilities, routes/schemas, plugin composition and dependency boundaries |
| [Authorization and audit](architecture/authorization-and-audit.md) | Runtime trust, policy and service ownership, authorization, consistency, transactions and audit |
| [Persistence](architecture/persistence.md) | Schema conventions, integrity, typed SQL and storage changes |
| [Frontend](architecture/frontend.md) | Client ownership, routing, composition, state, data integration and preview boundaries |
| [ADR 0001](adr/0001-api-policy-ownership.md) | Rationale for API policy ownership and database trust boundaries |
| [ADR 0002](adr/0002-transactional-audit-batching.md) | Rationale for synchronous transaction-owned audit batching |

## Design

| Reference | Ownership |
| --- | --- |
| [UI design](design/ui.md) | Visual language, controls, interaction, accessibility, responsive and shared presentation |
| [Design tokens](design/design-tokens.md) | CSS token authority, selection/admission, themes, visual-change approval and batch verification |

## Operations

| Reference | Ownership |
| --- | --- |
| [Development](operations/development.md) | Local and hosted-development targets, configuration, startup and environment recovery |
| [Database](operations/database.md) | Local schema/setup, credentials, linked CLI and authorized hosted migrations |
| [Auth and deployment](operations/auth-and-deployment.md) | Auth callbacks/email, dashboard settings, hosting and production readiness |
| [Verification](operations/verification.md) | Focused and complete gates, evidence boundaries, reviewed fixtures and performance procedures |
| [Current status](status.md) | Latest meaningful evidence for independent subsystems/environments |

## Agent workflows

[Documentation maintenance](agents/documentation.md) · [Domain terms and ADRs](agents/domain.md) · [Issue tracker](agents/issue-tracker.md) · [Triage roles](agents/triage-labels.md) · [Windows verification](agents/windows-verification.md) · [Coding standards](../CODING_STANDARDS.md)

Approved delivery specifications and tickets live in [GitHub Issues](https://github.com/JonDManningDev/the-crowded-table-app/issues); historical detail is recoverable through issues and Git history. An issue defines delivery scope, not an implicit change to accepted requirements. Follow [source authority and reconciliation](agents/documentation.md#source-authority-and-reconciliation) when requirements, decisions or source disagree. The active [tenant-setup benchmark plan](research/tenant-setup-benchmark-plan.md) is a retained executable verification input, not a new requirement.

The [root README](../README.md) is a separately protected public-facing overview, not this internal index.
