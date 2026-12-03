# The Crowded Table

## Summary and Features

The Crowded Table is a web app that provides a platform for building, facilitating, and sharing in community through board games and other face-to-face activities. It is a digital tool designed to drive in-person human connection.

The cornerstone for the initial MVP build is the "Communities" feature. Communities are digital presences and online hubs of real-world networks and come with a set of tools allowing those responsible for them to curate those networks and help deliver the interactions that fuel them. These tools include community ownership mechanisms, customizable settings and page content, membership management, privacy controls, app-wide community discovery and directory, staff appointments with configurable privileges, notifications and announcements, and a suite of dedicated web pages to deliver other supporting features in a community-specific way. These last, additional features reflect a community's core activities and interactions: Events, Tables, Competitions, and Discussions.

**Events** and **Tables** are get-togethers and activities on The Crowded Table. A "table" describes a gathering for a specific session of a particular game (boardgame or otherwise). Think "A Magical Mid-week Game Night: Terra Mystica (5 seats)" or "Weekend Warriors 5E Campaign: Session 12." An "event," on the other hand, is more general and is not tied to a specific play session, though it can have multiple tables associated with it. This means events can be as simple as "Movie Night at the Shop" or as complex as "Halloween Horror Game Extravaganza and Costume Party," which might include 5 separate tables where attendees can optionally sign up to play horror-themed games. In both cases The Crowded Table offers controls for location, timing, audience (public or member-only), reservations, and more. Events and tables can also have different levels of sponsorship, depending on the vision and configured policies of community owners. There can be "official" activities advertised and run directly by community staff, "community-public" activities hosted by authorized community members, or "private" invitation-only gatherings created between individuals in the community. Each of these happens under the broader umbrella of the associated community, so even unofficial activities can still contribute to the culture and sense of enjoyment within that community.

For those looking for competitive activities with an organized structure, The Crowded Table offers **Competitions**: a feature for organizing tournament brackets and leagues. In contrast to the standard, more casual tables, Competitions allow participating community members to keep score, be ranked, win recognition, and move through an organized flow of multiple game sessions at different times and venues. Whether it's **Magic: The Gathering**, **Warhammer**, **Monopoly**, or table tennis, the app can support an organized competition for any activity.

Lastly, threaded throughout the app is the **Discussions** feature. This includes contextual communication, like chats for individual tables and events, as well as community forum posts and even direct messaging between users. Discussions are backed by tools for community moderation and user-level blocking so that the interactive experience can be cultivated to remain positive and enjoyable for every community member.

## Current Status

**Last Updated**: December 2, 2026 at 1:53 PM

Some mocked behavior from the original demo still exists. The current focus is polishing up the current code of the API layer and establishing related expectations and verification structures to improve agentic code quality going forward. This should reduce rework and simultaneously increase development speed. Following this QA and training pass, I will return to building out the remaining user_accounts screens and then proceed to the Events and Tables features, with their corresponding slices of the Communities feature.

## Tech Stack

### Client

- **React** — Component-based user interface.
- **React Router** — Client-side routing and navigation.
- **React Compiler** — Automatic rendering optimizations.
- **CSS Modules** — Component-scoped styling.
- **CSS Custom Properties** — Semantic design tokens.
- **Vite** — Development server and build tooling.
- **Vitest & React Testing Library** — Client-side testing.

### Server

- **Node.js** — Server runtime.
- **Fastify** — REST API framework.
- **TypeBox** — Type-safe HTTP request and response schemas.
- **Kysely** — Type-safe SQL query builder.
- **node-postgres (pg)** — PostgreSQL driver and connection pooling.
- **Kysely Codegen** — Database type generation.
- **Node.js Test Runner** — API and integration testing.

### Database

- **PostgreSQL** — Relational database.
- **Supabase** — Managed PostgreSQL platform.
- **pgTAP** — Database testing.

### Authentication

- **Supabase Auth** — User authentication, account recovery and session management.
- **Supabase JS SDK** — Client-side session management and server-side identity verification.

### Shared Development Tooling

- **TypeScript** — Static typing across the client and server.
- **npm Workspaces** — Monorepo dependency and package management.
- **ESLint** — Static code analysis and architectural rule enforcement.
- **Supabase CLI & Docker** — Local database environment and migration management.

## Directory Structure

### Top-level Folders

- `client/`: the client workspace: React source, public assets, HTML, Vite/Vitest and frontend TypeScript configuration.
- `server/`: the API workspace: Fastify routes/services/policies, generated public/private Kysely database types, startup configuration, setup scripts and integration tests.
- `supabase/`: migrations, database configuration, preflight queries and access-verification tooling.
- `docs/`: product decisions, architecture, implementation evidence and operational instructions.

The root package owns repository commands, common TypeScript/ESLint tooling and one `package-lock.json`. Workspace-scoped manifests declare application dependencies.

### Feature-oriented Organization

Features are the collections of related app functionality described in "Summary and Features." Both client and server workspaces share a mirrored `/src/features` path to contain their respective portions of the codebase for each feature. This mirroring makes it easier for a developer to predict where corresponding logic can be found when working in either workspace. Carrying this optimization for consistency and predictability even further, every feature folder follows the same organizational pattern as every other feature folder within its same workspace (client or server).

#### Client Pattern

| File / Folder | -------------------------------------- Contents / Description -------------------------------------- |
| ------------- | ---------------------------------------------------------------------------------------------------- |
| `/components` | Smaller React components imported as children and composed by the parent page components             |
| `/pages`      | Larger React components, each with an associated URL path, that shape the content areas of UI views  |
| `api.ts`      | Client-side callers for the associated API layer endpoints                                           |
| `hooks.ts`    | Middle layer coordinating data fetchers (client-side API) and data consumers (React components)      |
| `types.ts`    | Client-side types used by the other files                                                            |

Client feature code is subdivided into 4 conceptual layers of responsibility:

- **The request layer** (`api.ts`)
- **The hook layer** (`hooks.ts`)
- **The display layer** (`/components` and `/pages`)
- **The type layer** (`types.ts`).

The subdivisions provide separation of concerns so that the client codebase is easier to modify, maintain, and understand. In particular, Hooks (e.g. `UseAccountPreferences`) are used so that the request layer can focuse purely on making HTTP requests to API endpoints, while the display layer can focuse purely on rendering the UI with data obtained by the request layer, without ever calling it directly. Instead, the hooks call the client-side API functions and package any returned data for use by the display layer components that need it. Finally, the `types.ts` files of the type layer act as a respository providing the shared vocabulary for the other layers to function.

#### Server Pattern

| ----- File ----- | -------------------------------------- Contents / Description ---------------------------------- |
| ---------------- | ------------------------------------------------------------------------------------------------ |
| `json-schema.ts` | TypeBox-powered JSON Schema repository for Fastify request validation and response serialization |
| `policies.ts`    | Authorization logic repository including functions for fetching and assessing request conditions |
| `routes.ts`      | Fastify route compositions that call service methods                                             |
| `service.ts`     | Service methods for corresponding routes                                                         |
| `types.ts`       | Server-side types used by service methods                                                        |

Server feature code is subdivided into 4 conceptual layers of responsibility:

- **The type layer** (`json-schema.ts` and `types.ts`)
- **The authorization layer** (`policies.ts`)
- **The route layer** (`routes.ts`)
- **The service layer** (`service.ts`)

The route layer handles directing Client HTTP requests to the appropriate methods of the service layer and supplying those methods with the parameters they need to function. Through Fastify and the JSON schema supplied by the type layer (specifically `json-schema.ts` files), the route layer also handles basic request verification and response serialization, without requiring additional hand-written functions and logic.

The methods and functions of the service layer can then focus on the business logic for processing each request. For every request that requires specific authorization beyond being a valid app user (e.g. signing up to a private community event) service functions call to specialized functions in the authorization layer to handle those determinations.

These specialized authorization functions are divided into "fact loaders," which are functions that make focused queries to the database to return the necessary facts to decide authorization, and "requirement functions," which read that loaded data and compare it against their logic to enforce authorization requirements. Most requirement functions represent a single criterion of eligibility and are, therefore, narrowly-focused and composable so that combinations of them can represent the full scope of a more complex authorization decision.

Supplying the authorization and service layers are typical TypeScript types from `types.ts` instead of from `json-schema.ts`. This is out of preference rather than necessity. The types produced by TypeBox for use in the requests and responses of `routes.ts` could also be used in `service.ts` and `policies.ts`, but I find them harder to comprehend at a glance than standard TypeScript. By using 2 sources of type truth, I accept the tradeoff that they will need to be kept in sync, while I get to keep both the efficiency of Fastify's request and response tooling, via JSON Schema, and the ease of comprehension when reviewing service logic that comes from standard TypeScript syntax.

## API Documentation

The Fastify API handles application data. Authentication itself (including registration, login and password recovery) is handled through Supabase Auth. All application API endpoints require a valid Supabase access token in the `Authorization: Bearer <token>` header, except for the three public community endpoints listed below and health checks. The public community endpoints accept an optional access token, but reject an invalid token if one is supplied. Health checks do not require authentication. Protected operations are subject to the relevant authorization rules, documented in the [intended access matrix](docs/16-intended-access-matrix.md).

In local development, the API is available at `http://127.0.0.1:3001`, and Vite proxies requests under `/api` to that address. **The endpoint inventory below is the accepted route reorganization target.** Issue #36 implements the User Accounts namespace, community own profile/preferences namespace and collision-safe public standing-reference paths listed below. Issue #32 implements the own entry-request read and four self-service lifecycle mutations. Issue #33 replaces the old dispatcher and the two standalone entry-request queue and disciplinary-review reads with the staff command route. Thirteen command kinds are implemented; the remaining twelve and the separate own participant-permission read are tracked in [the implementation record](docs/12-implementation-status.md#api-route-reorganization-tickets--published-2026-12-03). See the [accepted community route design](docs/34-community-api-route-reorganization-spec.md) for the administrative command and self-service lifecycle changes. The current implementation has 43 explicitly registered HTTP operations and a corresponding automatic `HEAD` route for each of the 26 `GET` routes. For implemented path parameters, query parameters, JSON request bodies and response schemas, see the feature's route and TypeBox schema files:

- Communities: [`routes.ts`](server/src/features/communities/routes.ts) and [`json-schema.ts`](server/src/features/communities/json-schema.ts).
- User Accounts: [`routes.ts`](server/src/features/user-accounts/routes.ts) and [`json-schema.ts`](server/src/features/user-accounts/json-schema.ts).

Application errors use a JSON response containing `code` and `requestId`. In particular, HTTP 409 with `code: "state_conflict"` means the requested operation is incompatible with the current state; it does not necessarily indicate that a previously valid request became stale.

### Communities

#### Public Access and Standing

- `GET /api/public/community-standings` — Retrieve the community account standing reference without reserving a community slug.
- `GET /api/public/communities/:slug` — Retrieve public landing information for a specific community.
- `GET /api/public/communities/:slug/directory` — List publicly visible community directory entries.

#### Creation and Self-service Lifecycle

- `POST /api/communities` — Create a new community.
- `GET /api/communities/:tenantId/accounts/me/entry-request` — Retrieve the current user's community entry request.
- `POST /api/communities/:tenantId/accounts/me/entry-request` — Initiate joining the community.
- `DELETE /api/communities/:tenantId/accounts/me/entry-request` — Withdraw the current user's specified entry request.
- `POST /api/communities/:tenantId/accounts/me/deactivate` — Deactivate the current user's community account.
- `POST /api/communities/:tenantId/accounts/me/reactivate` — Reactivate the current user's community account or request return when restricted.

#### Staff Commands

- `POST /api/communities/:tenantId/staff/commands` — Execute a staff-authorized administrative operation. The JSON body specifies the operation with `kind`:
  - Community account management: `approveJoinRequest`, `suspendAccount`, `removeUserFromCommunity`, `clearAccountRestriction`, `listEntryRequests`, `reviewAccount`, `listAccounts`.
  - Staff management: `grantStaffAssignment`, `resumeStaffAssignment`, `revokeStaffAssignment`, `reappointStaff`, `updateStaffPermissions`, `listStaffCandidates`, `listStaff`, `readStaff`.
  - Participant permissions: `listParticipantPermissions`, `readParticipantPermissions`, `updateParticipantPermissions`.
  - Community administration: `updateDetails`, `updateSettings`, `saveCopy`, `deleteCopy`, `archiveCommunity`, `restoreCommunity`, `audit`.

The 13 implemented kinds are `approveJoinRequest`, `suspendAccount`, `removeUserFromCommunity`, `clearAccountRestriction`, `listEntryRequests`, `reviewAccount`, `grantStaffAssignment`, `resumeStaffAssignment`, `revokeStaffAssignment`, `reappointStaff`, `updateStaffPermissions`, `archiveCommunity` and `restoreCommunity`. The other 12 kinds remain planned, with their existing administrative paths retained until the applicable checkpoint. Each of the 25 intended command kinds has its own required fields, return contract and staff or owner authorization requirements. See the [route reorganization specification](docs/34-community-api-route-reorganization-spec.md) for the mapping and authority boundaries.

#### Profiles and Preferences

- `GET /api/communities/:tenantId/accounts/:userId/profile` — Retrieve a specific user's community profile when visible to the requesting user.
- `PATCH /api/communities/:tenantId/accounts/me/profile` — Update the current user's community profile.
- `GET /api/communities/:tenantId/accounts/me/preferences` — Retrieve the current user's community-specific preferences.
- `PATCH /api/communities/:tenantId/accounts/me/preferences` — Update the current user's community-specific preferences.

#### Configuration and Page Content

- `GET /api/communities/:tenantId/details` — Retrieve the community's details.
- `GET /api/communities/:tenantId/settings` — Retrieve the community's settings.
- `GET /api/communities/:tenantId/copy` — Retrieve customized community page content.

#### Directories and Account Records

- `GET /api/communities/:tenantId/directory` — List entries in the community member directory.
- `GET /api/communities/:tenantId/accounts/:userId` — Retrieve a specific community's account record for a user.

#### Self-service Participant Permissions

- `GET /api/communities/:tenantId/accounts/me/permissions` — Retrieve the current user's own participant permissions.

### User Accounts

- `GET /api/user-accounts/me/preferences` — Retrieve the current user's account preferences.
- `PUT /api/user-accounts/me/preferences` — Update the current user's account preferences.
- `GET /api/user-accounts/me/profile` — Retrieve the current user's global profile.
- `PUT /api/user-accounts/me/profile` — Save the current user's global profile.
- `GET /api/user-accounts/me/communities` — List the current user's community relationships.
- `GET /api/user-accounts/profiles` — Search for discoverable global profiles.
- `GET /api/user-accounts/profiles/:userId` — Retrieve another user's global profile when visible to the requesting user.
- `GET /api/user-accounts/me/blocks` — List the users the current user has blocked.
- `PUT /api/user-accounts/me/blocks/:userId` — Block a user.
- `DELETE /api/user-accounts/me/blocks/:userId` — Unblock a user.

### Health

- `GET /health/live` — Check whether the API process is running (`{ "live": true }`).
- `GET /health/ready` — Check whether the API is ready to serve requests, including database runtime readiness (`{ "ready": true }` on success; HTTP 503 if unavailable).

## User Views

## Local Installation Instructions

These instructions run the client, API, database and authentication services locally, independently of any hosted Supabase project. Run the commands from the repository root after cloning. On Windows PowerShell, use `npm.cmd` and `npx.cmd` if script execution policy blocks `npm` or `npx`.

1. **Install prerequisites:**
   - Node.js 22.22.2 (the version used in CI) or a newer compatible LTS release, including npm.
   - Git.
   - Docker, running before starting Supabase. The Supabase CLI is invoked via `npx`, so a separate global installation is not required.

2. **Clone the repository:**

   ```sh
   git clone https://github.com/JonDManningDev/the-crowded-table-app.git
   cd the-crowded-table-app
   ```

3. **Install dependencies:**

   ```sh
   npm ci
   ```

4. **Start local Supabase and apply database migrations:**

   ```sh
   npx --yes supabase start
   npx --yes supabase migration up --local
   ```

5. **Set up environment variables:**

   ```sh
   npm run setup:local -w server
   ```

   On a fresh local stack, this configures the restricted application database login and generates `server/.env.local` and `client/.env.local-api.local`. Keep these files local and out of version control. The client file contains public Supabase Auth configuration; the database credential and cursor key belong only in the server file.

   When returning to an already configured stack, reuse the existing files and credentials rather than rotating them. If local endpoints have changed, reconcile the saved configuration with the local Supabase status before starting the app.

6. **Start the API server:**

   ```sh
   npm run dev:api:local
   ```

   The API listens at `http://127.0.0.1:3001` by default. Check [API readiness](http://127.0.0.1:3001/health/ready) before starting the client.

7. **Start the client:**

   In a separate terminal, from the repository root:

   ```sh
   npm run dev:local
   ```

8. **Visit the app in your browser:**
   - Go to [http://localhost:5173](http://localhost:5173).
   - Register a new account with a password of at least 12 characters, then use the local email inbox at [http://localhost:54324](http://localhost:54324) to confirm your email address.
   - Supabase Studio is available at [http://localhost:54323](http://localhost:54323).

Use the `:local` development commands for this setup. `npm run dev` and `npm run dev:api` target the separately configured hosted development database instead. See the [local database development instructions](supabase/README.md#local-development) for additional setup and migration guidance.

## Verification

Run these commands from the repository root:

| Command | Verification |
| --- | --- |
| `npm test` | Client tests, database-independent server HTTP/contract and shared infrastructure tests, and server coding standards tests. |
| `npm run verify` | ESLint (including JavaScript undefined-variable checks), feature layout validation, all `npm test` suites, TypeScript checks and client production build. No Docker or Supabase credentials required. |
| `npm run verify:local` | Real local Auth/API integration, authorization, concurrency, retry and audit checks, database type and catalog verification, local Data API and policy tests, pgTAP and SQL lint. |

GitHub Actions runs `npm run verify` on branch pushes and pull requests. For full automated local verification, run both `npm run verify` and `npm run verify:local`; the latter does not include the former. Run `npm run verify:local` against an already configured local Supabase stack with current migrations and the existing `server/.env.local` runtime credential. The local suites manage their own test fixtures and API listeners. Neither command starts, resets, migrates or reconfigures the database. SQL lint checks both `public` and `app_private` and fails on warnings or errors.

For focused verification:

- `npm test -w client` — Client tests.
- `npm run test:http -w server` — Database-independent HTTP, reviewed contract baseline, startup and shared infrastructure tests.
- `npm run test:standards -w server` — Server coding and architectural standards tests.
- `npm run test:local -w server` — Local API integration tests (requires the configured local stack).
- `npm run verify:types` — Verify checked-in generated database types against the local schema. Use `npm run regen:types` after intentional schema changes.

Passing CI does not replace real-database, migration replay/upgrade, authorization, concurrency or browser checks required by an implementation specification. See the [implementation status](docs/12-implementation-status.md) for recorded verification results, the [Supabase README](supabase/README.md#local-development) for database tooling, and the [Windows verification guide](docs/agents/windows-verification.md) for PowerShell and sandbox troubleshooting.
