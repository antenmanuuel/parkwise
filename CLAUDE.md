# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

ParkWise: a Stony Brook University parking management system (CSE 416 team project). It has two independent npm packages, `client/` (React 18 + Vite + Tailwind v4) and `server/` (Express + Mongoose, CommonJS). The root `package.json` only has deploy/build glue and Cypress.

## Commands

Install each package separately (`cd server && npm install`, `cd client && npm install`). The root build runs the client install with `--force`.

Server (`cd server`):
- `npm run dev`: nodemon. `npm start`: plain node. Requires `server/.env` with at least `JWT_SECRET` (the process exits without it) and `MONGODB_URI`. Copy `.env.example` in `server/` and `client/` to get started.
- `npm test`: Jest with `--detectOpenHandles`. Coverage is always on (`jest.config.js`).
- Run a single file with `npx jest tests/lots.test.js`, or a single test with `npx jest tests/lots.test.js -t "test name"`.
- `npm run test:concurrency` (or `node server/tests/concurrencyTest.js -u 20 -c 5` from the root) runs a race test that has many users booking a limited lot through the API. Start the server first, with the same `.env`. It refuses to run against a non-local `MONGODB_URI`. It writes `concurrency-test-results-*.json` files.
- `npm run test:claude`, `npm run test:parking`, `npm run list:buildings`: manual scripts in `server/scripts/`.

Client (`cd client`):
- `npm run dev` (Vite, port 5173), `npm run build` (outputs `client/dist`), `npm run lint` (ESLint 9 flat config).
- Requires `client/.env` with `VITE_REACT_APP_API_URL` (defaults to `http://localhost:8080/api`), `VITE_REACT_APP_MAPBOX_TOKEN` and `VITE_STRIPE_PUBLISHABLE_KEY`.

E2E: start both the server and the client, then from the repo root run `npx cypress run` or `npx cypress open` (baseUrl `http://localhost:5173`, specs in `cypress/e2e/`, fixtures in `cypress/fixtures/`).

## Architecture

**Server (`server/server.js`)** is a single file that wires everything together:
- The Stripe webhook `POST /webhook/stripe` is registered *before* `express.json()` because it needs the raw body. It changes `Reservation` payment/status by `stripePaymentIntentId`, and returns 503 if `STRIPE_WEBHOOK_SECRET` isn't set. Keep it above the JSON middleware.
- The route prefixes are `/api` (auth and tickets are mounted at the bare `/api`), `/api/user` (singular, from `routes/users.js`), `/api/admin`, `/api/admin/statistics` and `/api/statistics` (both use `routes/statistics.js`), `/api/lots` (main lot CRUD), `/api/lot` (`routes/lot.js`, a small separate router), `/api/permit-types`, `/api/permits`, `/api/reservations`, `/api/cars`, `/api/contact`, `/api/event-parking` and `/api/chatbot`.
- On startup, and again every 24h via `setInterval`, it runs `updateExpiredPermits` and `updateExpiredReservations` from `utils/`. If the port is busy it tries up to 5 ports in sequence.
- In production (`NODE_ENV=production`) it also serves `client/dist` and falls back to `index.html`.
- `config/db.js` connects with retry logic and seeds a default admin (`admin@stonybrook.edu` / `admin123`) and, when the lots collection is empty, the official SBU lots from `data/sbuParkingLots.json`. Run `npm run sync:lots` to apply that file to an existing database (upserts by `lotId`).
- Campus data lives in `server/data/`. `sbuParkingLots.json` has lot locations from the official SBU parking map (KML outlines) and addresses from Mapbox reverse geocoding. Its space counts are estimates from lot area, because SBU doesn't publish them. `sbuBuildings.json` uses the same coordinates as `client/src/utils/sbuLocations.js`, plus nicknames for chatbot matching. Keep these two building lists in sync.

**Auth** is a JWT bearer token signed with `{ userId, email, userType, ... }`. `middleware/auth.js` exports `verifyToken` (sets `req.user`), `isAdmin`, and `verifyAdmin = [verifyToken, isAdmin]`. Roles (`models/users.js`) are `student | faculty | admin | visitor`, and accounts also have an approval/status state (`pending | active | inactive`) that admins manage. Faculty-only features include event parking requests.

**Domain logic lives in the route handlers.** There's no controller or service layer, except `services/` for email (Nodemailer, turned off by `EMAIL_ENABLED` in `emailService.js` and `client/src/utils/features.js`), Claude chatbot (`claudeService.js`, with a rule-based fallback when there's no `ANTHROPIC_API_KEY`) and building lookup. Lot capacity is tracked with `Lot.availableSpaces`, which reservation create/cancel/expire paths change. Use `claimSpace` and `releaseSpace` from `utils/lotCapacity.js` in any new path that takes or frees a spot: they are atomic, so simultaneous bookings can't overbook a lot. Hourly prices come from `utils/pricing.js`, which `client/src/utils/pricing.js` mirrors. Keep the two in sync, because the server refuses a paid booking that arrives without a card.

**Client:**
- `src/utils/api.js` is the single API layer: one axios instance plus exported service objects (`AuthService`, `LotService`, `ReservationService`, `PermitService`, `AdminService`, etc.). A request interceptor attaches `Authorization: Bearer <token>` from localStorage. On a network error, a response interceptor cycles through fallback base URLs (8080/3000/5000). Add new endpoints there rather than calling axios from components.
- `src/AppContent.jsx` holds the auth state (user and token are kept in localStorage), the `ProtectedRoute` wrapper (`requiredUserType="admin"` etc.), role-based redirect after login (`/dashboard`, `/admin-dashboard`, `/faculty-dashboard`), the inactivity timer and all route definitions.
- Pages are in `src/pages/` with `admin/` and `faculty/` subfolders. Maps use Mapbox (`react-map-gl`) with campus data in `utils/sbuLocations.js` and `utils/pathFinding.js`. Payments use Stripe Elements (`StripeProvider`, `PaymentPage`).
- Env access goes through `src/utils/env.js`.

**Tests (`server/tests/*.test.js`)** don't use a real database. Each file builds a minimal Express app, `jest.mock`s the Mongoose models and `../middleware/auth` (injecting a fake `req.user`), and then mounts the router under test. Follow the same pattern for new route tests. The exceptions are `bookingFlow.test.js` and `chatbot.test.js`, which use an in-memory MongoDB. Coverage excludes `routes/lot.js` and `routes/statistics.js`.

## Deployment

The project runs locally or on Vercel (`vercel.json`, `VERCEL_DEPLOYMENT.md`). On Vercel, `api/index.js` exports the Express app as one function: `server.js` checks `process.env.VERCEL` and then connects per instance with `connectOnce`, skips `listen` and `setInterval`, uses campus time, and runs the expiry check from a daily cron at `/api/cron/expire`. Write files only to the temp folder there. `ADMIN_PASSWORD` is required online, because `admin123` is only used locally. Older Heroku docs remain (`HEROKU_*.md`, root `heroku-postbuild` script). The server's CORS allowlist is hard-coded in `server.js` (localhost:3000/5173, 127.0.0.1:5173, `CLIENT_URL` and the site's own Vercel addresses), so update it when you add a new frontend origin.

## Conventions

Many files begin with `// TP:` comments that disclose AI assistance (a course requirement). Keep existing TP headers intact when editing those files.
