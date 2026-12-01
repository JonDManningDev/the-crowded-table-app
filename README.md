# The Crowded Table

## Summary and Features

The Crowded Table is a web app that provides a platform for building, facilitating, and sharing in community through board games and other face-to-face activities. It is a digital tool designed to drive in-person human connection.

The cornerstone for the initial MVP build is the "Communities" feature. Communities are digital presences and online hubs of real-world networks and come with a set of tools allowing those responsible for them to curate those networks and help deliver the interactions that fuel them. These tools include community ownership mechanisms, customizable settings and page content, membership management, privacy controls, app-wide community discovery and directory, staff appointments with configurable privileges, notifications and announcements, and a suite of dedicated web pages to deliver other supporting features in a community-specific way. These last, additional features reflect a community's core activities and interactions: Events, Tables, Competitions, and Discussions.

**Events** and **Tables** are get-togethers and activities on The Crowded Table. A "table" describes a gathering for a specific session of a particular game (boardgame or otherwise). Think "A Magical Mid-week Game Night: Terra Mystica (5 seats)" or "Weekend Warriors 5E Campaign: Session 12." An "event," on the other hand, is more general and is not tied to a specific play session, though it can have multiple tables associated with it. This means events can be as simple as "Movie Night at the Shop" or as complex as "Halloween Horror Game Extravaganza and Costume Party," which might include 5 separate tables where attendees can optionally sign up to play horror-themed games. In both cases The Crowded Table offers controls for location, timing, audience (public or member-only), reservations, and more. Events and tables can also have different levels of sponsorship, depending on the vision and configured policies of community owners. There can be "official" activities advertised and run directly by community staff, "community-public" activities hosted by authorized community members, or "private" invitation-only gatherings created between individuals in the community. Each of these happens under the broader umbrella of the associated community, so even unofficial activities can still contribute to the culture and sense of enjoyment within that community.

For those looking for competitive activities with an organized structure, The Crowded Table offers **Competitions**: a feature for organizing tournament brackets and leagues. In contrast to the standard, more casual tables, Competitions allow participating community members to keep score, be ranked, win recognition, and move through an organized flow of multiple game sessions at different times and venues. Whether it's **Magic: The Gathering**, **Warhammer**, **Monopoly**, or table tennis, the app can support an organized competition for any activity.

Lastly, threaded throughout the app is the **Discussions** feature. This includes contextual communication, like chats for individual tables and events, as well as community forum posts and even direct messaging between users. Discussions are backed by tools for community moderation and user-level blocking so that the interactive experience can be cultivated to remain positive and enjoyable for every community member.

## Current Status

**Last Updated**: December 1, 2026 at 10:51 AM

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

Features are the collections of related app functionality described in "Summary and Features." Both client and server workspaces share a mirrored `/src/features` path to contain their respective portions of the codebase for each feature. This mirroring makes it easier for a developer to predict where corresponding logic can be found when working in either workspace. Carrying this optimization for consistency and predictability even further, every feature folder follows the same organizational pattern as every other feature folder within its same workspace.

#### Client Pattern

| File / Folder | -------------------------------------- Contents / Description -------------------------------------- |
| ------------- | ---------------------------------------------------------------------------------------------------- |
| `/components` | Smaller React components imported as children and composed by the parent page components             |
| `/pages`      | Larger React components, each with an associated URL path, that shape the content areas of UI views  |
| `api.ts`      | Client-side callers for the associated API layer endpoints                                           |
| `hooks.ts`    | Middle layer coordinating data fetchers (client-side API) and data consumers (React components)      |
| `types.ts`    | Client-side types used by the other files                                                            |

Client feature code is subdivided into 4 layers of responsibility:

- **The request layer** (`api.ts`)
- **The hook layer** (`hooks.ts`)
- **The display layer** (`/components` and `/pages`)
- **The type layer** (`types.ts`).

The subdivisions provide separation of concerns so that the client codebase is easier to modify, maintain, and understand. In particular, Hooks (e.g. `UseAccountPreferences`) are used so that the request layer can focuse purely on making HTTP requests to API endpoints, while the display layer can focuse purely on rendering the UI with data obtained by the request layer, without ever calling it directly. Instead, the hooks call the client-side API functions and package any returned data for use by the display layer components that need it. Finally, the `types.ts` files of the type layer act as a respository providing the shared vocabulary for the other layers to function.

#### Server Pattern

| ----- File ----- | -------------------------------------- Contents / Description -------------------------------------- |
| ---------------- | ---------------------------------------------------------------------------------------------------- |
| `json-schema.ts` | TypeBox-powered JSON Schema repository for Fastify request validation and response serialization     |
| `policies.ts`    | Authorization logic repository including functions for fetching and assessing request conditions     |
| `routes.ts`      | Fastify route compositions that call service methods                                                 |
| `service.ts`     | Service methods for corresponding routes                                                             |
| `types.ts`       | Server-side types used by service methods                                                            |

Server feature code is subdivided into 4 layers of responsibility:

- **The type layer** (`json-schema.ts` and `types.ts`)
- **The authorization layer** (`policies.ts`)
- **The route layer** (`routes.ts`)
- **The service layer** (`service.ts`)

## API Documentation

The Fastify API handles application data. Authentication itself (including registration, login and password recovery) is handled through Supabase Auth. All application API endpoints require a valid Supabase access token in the `Authorization: Bearer <token>` header, except for the public community endpoints listed below and health checks. The public community endpoints also accept an optional access token. All protected operations are subject to the relevant authorization rules.

### Communities

#### Public Access and Standing

- `GET /api/community-standings` — Retrieve the community account standing reference.
- `GET /api/public/communities/:slug` — Retrieve public landing information for a specific community.
- `GET /api/public/communities/:slug/directory` — List publicly visible community directory entries.

#### Creation and Lifecycle

- `POST /api/communities` — Create a new community.
- `POST /api/communities/:tenantId/commands` — Execute a community lifecycle command. Supported operations include joining, deactivation, reactivation, withdrawing or approving entry requests, suspension, removal, clearing restrictions, staff appointment, resumption, revocation, reappointment, updating staff permissions, and archiving or restoring the community.

#### Requests and Reviews

- `GET /api/communities/:tenantId/me/request` — Retrieve the current user's community entry request.
- `GET /api/communities/:tenantId/accounts/:target/review` — Retrieve information for reviewing a specific community account.
- `GET /api/communities/:tenantId/staff-candidates` — List eligible candidates for staff appointments.
- `GET /api/communities/:tenantId/activation-requests` — List pending community entry requests.

#### Profiles and Preferences

- `GET /api/communities/:tenantId/accounts/:userId/profile` — Retrieve a specific user's community profile when visible to the requesting user.
- `PATCH /api/communities/:tenantId/me/profile` — Update the current user's community profile.
- `GET /api/communities/:tenantId/me/preferences` — Retrieve the current user's community-specific preferences.
- `PATCH /api/communities/:tenantId/me/preferences` — Update the current user's community-specific preferences.

#### Configuration and Page Content

- `GET /api/communities/:tenantId/details` — Retrieve the community's details.
- `PATCH /api/communities/:tenantId/details` — Update the community's details.
- `GET /api/communities/:tenantId/settings` — Retrieve the community's settings.
- `PATCH /api/communities/:tenantId/settings` — Update the community's settings.
- `GET /api/communities/:tenantId/copy` — Retrieve customized community page content.
- `PUT /api/communities/:tenantId/copy/:contentKey` — Save custom content for a specific community page content key.
- `DELETE /api/communities/:tenantId/copy/:contentKey` — Remove a content override, restoring the default content.

#### Directories and Account Records

- `GET /api/communities/:tenantId/directory` — List entries in the community member directory.
- `GET /api/communities/:tenantId/accounts` — List community account records for the community owner.
- `GET /api/communities/:tenantId/accounts/:userId` — Retrieve a specific community's account record for a user.

#### Staff and Participant Permissions

- `GET /api/communities/:tenantId/staff` — List community staff records.
- `GET /api/communities/:tenantId/staff/:userId` — Retrieve a specific user's community staff record.
- `GET /api/communities/:tenantId/participant-permissions` — List community participant permission records.
- `GET /api/communities/:tenantId/accounts/:userId/permissions` — Retrieve a specific community account's participant permissions.
- `PATCH /api/communities/:tenantId/accounts/:userId/permissions` — Update a community account's participant permissions.

#### Audit History

- `GET /api/communities/:tenantId/history` — Retrieve authorized community account and staff audit history.

### User Accounts

- `GET /api/me/preferences` — Retrieve the current user's account preferences.
- `PUT /api/me/preferences` — Update the current user's account preferences.
- `GET /api/me/profile` — Retrieve the current user's global profile.
- `PUT /api/me/profile` — Save the current user's global profile.
- `GET /api/me/communities` — List the current user's community relationships.
- `GET /api/profiles` — Search for discoverable global profiles.
- `GET /api/profiles/:userId` — Retrieve another user's global profile when visible to the requesting user.
- `GET /api/me/blocks` — List the users the current user has blocked.
- `PUT /api/me/blocks/:userId` — Block a user.
- `DELETE /api/me/blocks/:userId` — Unblock a user.

### Health

- `GET /health/live` — Check whether the API process is running.
- `GET /health/ready` — Check whether the API is ready to serve requests, including database readiness.

## User Views

## Local Installation Instructions

These instructions run the client, API, database and authentication services locally, independently of any hosted Supabase project.

1. **Install prerequisites:**
   - Node.js 22.22.2 or a newer compatible LTS release (including npm).
   - Git.
   - Docker, running before starting Supabase.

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

   On a fresh local stack, this configures the restricted application database login and generates `server/.env.local` and `client/.env.local-api.local`. Keep these files local and use the existing credentials when returning to an already configured stack.

6. **Start the API server:**

   ```sh
   npm run dev:api:local
   ```

   The API listens at `http://127.0.0.1:3001` by default.

7. **Start the client:**

   In a separate terminal, from the repository root:

   ```sh
   npm run dev:local
   ```

8. **Visit the app in your browser:**
   - Go to [http://localhost:5173](http://localhost:5173).
   - After registering a new account, use the local email inbox at [http://localhost:54324](http://localhost:54324) to confirm your email address.

See the [Supabase README](supabase/README.md) for additional database setup and development instructions.

## Verification

Run these commands from the repository root:

| Command                | Verification                                                                                                       |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `npm test`             | Client tests and database-independent server tests.                                                                |
| `npm run verify`       | ESLint, both test suites, TypeScript checks and production build. No Docker or Supabase credentials required.      |
| `npm run verify:local` | Full local API integration, database type and catalog checks, local Data API and policy tests, pgTAP and SQL lint. |

GitHub Actions runs `npm run verify` on branch pushes and pull requests. Run `npm run verify:local` against an already configured local Supabase stack with current migrations and the existing `server/.env.local` runtime credential. Neither command starts, resets, migrates or reconfigures a database. SQL lint fails on warnings or errors.

For focused verification, use `npm test -w client`, `npm run test:http -w server`, `npm run test:local -w server` or the applicable commands in the [Supabase README](supabase/README.md). Passing CI does not replace real-database, migration replay/upgrade, authorization, concurrency or browser checks required by an implementation specification. See the [Windows verification guide](docs/agents/windows-verification.md) for PowerShell and sandbox troubleshooting.
