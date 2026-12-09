# OctoFit Tracker architecture

OctoFit Tracker is a three-tier application for a school fitness program. The starter code includes API contracts and intentionally incomplete implementation points so you can use GitHub Copilot agent mode in a test-driven loop.

![Three-tier OctoFit architecture](../.github/images/octofit-architecture.svg)

## Tier boundaries

- **Presentation tier**: React 19, Vite, React Router, Bootstrap, and a shared API client in `octofit-tracker/frontend/src`.
- **Logic tier**: Express and TypeScript routes/services in `octofit-tracker/backend/src` expose `/api/*` behavior on port `8000`.
- **Data tier**: Mongoose models and seed data in `octofit-tracker/backend/src/models` and `src/scripts/seed.ts` persist to MongoDB on port `27017`.

## Ports and environment rules

- MongoDB: `27017`
- Express API: `8000`
- Vite frontend: `5173`
- The browser calls relative `/api` paths. Vite proxies them to `http://localhost:8000`, so the unauthenticated API port stays private in Codespaces. `VITE_API_BASE_URL` can override the base URL.

## API contract

| Capability | Method and path | Expected behavior |
| --- | --- | --- |
| Activity tracking | `GET /api/activities`, `POST /api/activities` | List and create valid activity records. POST accepts `userId`, `teamId`, `type`, and `minutes`; `userId` and `teamId` must be well-formed IDs for an existing user and team; otherwise respond with a deliberate 4xx (never a 500 from a cast error). A created activity stores the submitted `user`, `team`, `type`, and `minutes` plus computed `points` and `occurredAt`. |
| Teams | `GET /api/teams`, `POST /api/teams` | List and create teams with members. Created and listed teams keep the submitted `name` and `mascot`. Reject a team without a name with `400`. |
| Leaderboard | `GET /api/leaderboard` | Return teams ordered by the sum of their activity points, highest first. Each entry has `teamName`, `totalPoints`, and a 1-based `rank`. |
| Workout suggestions | `GET /api/workouts/suggestions/:userEmail` | Recommend workouts from recent activity patterns for the matching seeded user's email address. The first suggestion's `focus` matches that user's goal or recent activity, with a `reason` explaining why. An email with no matching user returns a deliberate 4xx (for example, `404`). |

## Implementation decisions

- Presentation tier decision: Keep React 19, Vite, React Router, and Bootstrap presentation unchanged until the frontend tier; use relative `/api` paths through the shared client in later implementation.
- Logic tier decision: Leave Express routes and services unchanged while completing the data tier; preserve `/api/*` contracts for the API tier.
- Data tier decision: Implement Mongoose invariants in `octofit-tracker/backend/src/models` and representative, stable fixtures in `src/scripts/seed.ts`, preserving unrelated MongoDB records.
- Activity tracking approach: Add required relationships and fields for user, team, type, minutes, points, and `occurredAt`; run the data contract after this model first.
- Team management approach: Require team name and mascot, default members to an empty array, and keep member ObjectIds linked to users.
- Leaderboard approach: Preserve activity point data in the model seed so the API tier can aggregate totals without changing data-contract expectations.
- Workout suggestions approach: Require workout focus, minutes, and difficulty, and seed endurance and strength representatives for later user-pattern matching.

## Step 2 implementation plan

- Scope only Mongoose models and `src/scripts/seed.ts`; do not edit API routes/services or React components.
- Add required validation in `User`, `Team`, `Activity`, and `Workout`, including team member defaults and relationship fields.
- Seed at least three users/teams/activities/workouts through stable upserts; reconcile a demo user's previous team membership.
- Preserve sentinel and unrelated records, and never call `deleteMany({})` in seed logic.
- Verify each change with `npm run test:data --prefix octofit-tracker/backend`.
- Run `npm run seed --prefix octofit-tracker/backend` twice to confirm idempotency.

## Test plan

Record the commands you run and what each failure means.

- Data-tier command: `npm run test:data --prefix octofit-tracker/backend`
- API command: `npm run test:api --prefix octofit-tracker/backend`
- Frontend command: `npm test --prefix octofit-tracker/frontend`
- Backend build command: `npm run build --prefix octofit-tracker/backend`
- Frontend build command: `npm run build --prefix octofit-tracker/frontend`
