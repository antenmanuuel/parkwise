# ParkWise - Stony Brook University Parking Management System

ParkWise is a web app for parking at Stony Brook University. Students, faculty and visitors can find a lot near their building, reserve and pay for a space, and manage permits and citations. Admins manage lots, users, permits and revenue.

**Live site:** https://parkwise-lake.vercel.app

Payments are in Stripe's test mode, and an admin approves each new account before it can sign in. You can also run it locally or [deploy your own copy to Vercel](VERCEL_DEPLOYMENT.md).

**CSE 416, Professor Abid Malik. Team SBU11:** Tahir Tuzun, Srinesh Ramesh, Andrew Moscheni, Anten Manuuel

- [Features](#features)
- [Screenshots](#screenshots)
- [Run it locally](#run-it-locally)
- [Architecture](#architecture)
- [Project structure](#project-structure)
- [Testing](#testing)
- [API reference](#api-reference)
- [Troubleshooting](#troubleshooting)

## Features

- **Find parking:** search by campus building and time on a Mapbox map, with lots sorted by distance.
- **Reservations:** book, extend and cancel, with card payments and refunds through Stripe.
- **Permits:** buying a space in a permit lot also creates the permit.
- **Citations and billing:** view and pay citations, see payment history and download PDF receipts.
- **Event parking:** faculty request spaces for events, and admins approve or deny them.
- **Admin dashboard:** manage users, lots, permits, citations and contact messages, and export revenue reports as PDF or CSV.
- **Chatbot:** answers parking questions using live lot data. It uses Claude Sonnet 5.6 if you add a key, and built-in replies if you don't.
- **Notifications:** inside the app. Email is turned off for now.

## Screenshots

<img src="docs/screenshots/home.png" alt="ParkWise home page">

### Get an account

<table>
  <tr>
    <td width="50%" valign="top"><b>Create an account</b><br>Register as a student, faculty or staff member, or visitor.<br><br><img src="docs/screenshots/register.png" alt="Registration form"></td>
    <td width="50%" valign="top"><b>Get approved</b><br>An admin approves each new account before its first sign-in.<br><br><img src="docs/screenshots/admin-approve.png" alt="Pending approvals table with Approve and Deny buttons"></td>
  </tr>
</table>

### Book a space

<table>
  <tr>
    <td width="50%" valign="top"><b>1. Search</b><br>Pick a building, a date and times.<br><br><img src="docs/screenshots/search.png" alt="Search form next to a campus map of parking lots"></td>
    <td width="50%" valign="top"><b>2. Choose a lot</b><br>The nearest lots come first, with open spaces and prices.<br><br><img src="docs/screenshots/results.png" alt="List of lots near Javits Lecture Center beside a map"></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><b>3. Check the details</b><br>See the route to your building and the cost.<br><br><img src="docs/screenshots/lot-details.png" alt="Lot 19 details with a route map and a $5.00 estimate"></td>
    <td width="50%" valign="top"><b>4. Add your vehicle</b><br>Enter a car, or pick one you saved.<br><br><img src="docs/screenshots/vehicle.png" alt="Vehicle form with license plate, make and model"></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><b>5. Pay</b><br>Pay by card through Stripe. This is a Stripe test card.<br><br><img src="docs/screenshots/payment.png" alt="Payment form with an order summary"></td>
    <td width="50%" valign="top"><b>6. Booked</b><br>You get a reservation number and a summary.<br><br><img src="docs/screenshots/confirmed.png" alt="Confirmation page for a reservation at Lot 19"></td>
  </tr>
</table>

### After booking

<table>
  <tr>
    <td width="50%" valign="top"><b>Your dashboard</b><br>Extend or cancel reservations, and see permits, vehicles, payments and citations.<br><br><img src="docs/screenshots/dashboard.png" alt="Student dashboard with one active reservation"></td>
    <td width="50%" valign="top"><b>Citations</b><br>See what you owe, and pay it.<br><br><img src="docs/screenshots/citations.png" alt="List of two unpaid citations"></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><b>Chatbot</b><br>Ask about parking from any page.<br><br><img src="docs/screenshots/chatbot.png" alt="Chatbot answering a question about parking near Javits"></td>
  </tr>
</table>

### Event parking and admin

<table>
  <tr>
    <td width="50%" valign="top"><b>Request event parking (faculty)</b><br>Submit a request and follow its status.<br><br><img src="docs/screenshots/event-requests.png" alt="Faculty list with one pending event request"></td>
    <td width="50%" valign="top"><b>Review event requests (admin)</b><br>Open a request to approve or deny it.<br><br><img src="docs/screenshots/admin-events.png" alt="Admin table with one pending event request"></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><b>Manage lots (admin)</b><br>Add, edit, deactivate or delete lots.<br><br><img src="docs/screenshots/admin-lots.png" alt="Admin table of parking lots"></td>
  </tr>
</table>

## Run it locally

### 1. Install the prerequisites

- [Node.js](https://nodejs.org) 22 or newer
- [MongoDB Community Server](https://www.mongodb.com/docs/manual/installation/), running on your computer

On macOS, you can install and start MongoDB with Homebrew:

```bash
brew tap mongodb/brew
brew install mongodb-community
brew services start mongodb-community
```

### 2. Get the code and install packages

```bash
git clone https://github.com/antenmanuuel/parkwise.git
cd parkwise
(cd server && npm install)
(cd client && npm install)
```

### 3. Add your settings

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Set `JWT_SECRET` in `server/.env` to a long random string, such as the output of `openssl rand -hex 32`. That's the only value you must fill in. The rest turn on extra features:

| File | Setting | What it's for | Without it |
|---|---|---|---|
| `server/.env` | `MONGODB_URI` | Database address | Already set to your local MongoDB |
| `server/.env` | `JWT_SECRET` | Signs login tokens | The server won't start |
| `server/.env` | `STRIPE_SECRET_KEY` | Payments | Paid bookings fail, and free ones still work |
| `server/.env` | `STRIPE_WEBHOOK_SECRET` | Payment updates sent by Stripe | Webhooks are rejected, and checkout still works |
| `server/.env` | `ANTHROPIC_API_KEY` | AI chatbot replies | The chatbot uses built-in replies |
| `client/.env` | `VITE_REACT_APP_MAPBOX_TOKEN` | Maps | Maps don't load |
| `client/.env` | `VITE_STRIPE_PUBLISHABLE_KEY` | Card form at checkout | You can't enter a card |

Use Stripe **test** keys, with both keys from the same account. You can then pay with the test card `4242 4242 4242 4242`, any future expiry date and any CVC.

The `.env` files are ignored by Git. Never commit real keys.

### 4. Start the app

Run each part in its own terminal:

```bash
cd server && npm run dev    # API on http://localhost:8080
```

```bash
cd client && npm run dev    # App on http://localhost:5173
```

Open http://localhost:5173. The first time the server starts, it adds 58 campus lots and an admin account:

- **Email:** `admin@stonybrook.edu`
- **Password:** `admin123`

New accounts need approval before they can sign in. Register one, sign in as the admin, and approve it under **Pending Approvals**.

### Optional: Stripe webhooks

With the [Stripe CLI](https://docs.stripe.com/stripe-cli) installed, run this command, copy the secret it prints into `STRIPE_WEBHOOK_SECRET`, and restart the server:

```bash
stripe listen --forward-to localhost:8080/webhook/stripe
```

## Architecture

ParkWise has two separate npm packages: a React client and an Express API. They communicate over JSON, and only the server connects to the database.

```mermaid
flowchart LR
    subgraph Browser
        UI["React client<br/>Vite, Tailwind CSS<br/>localhost:5173"]
    end
    subgraph Computer["Your computer"]
        API["Express API<br/>localhost:8080"]
        DB[("MongoDB<br/>localhost:27017")]
    end
    subgraph Services["Outside services"]
        Stripe
        Mapbox
        Claude["Claude API"]
    end
    UI -->|"JSON + login token"| API
    API -->|Mongoose| DB
    UI -->|map tiles| Mapbox
    UI -->|card details| Stripe
    API -->|charges and refunds| Stripe
    Stripe -.->|webhooks| API
    API -->|chatbot prompts| Claude
```

Card numbers go straight from the browser to Stripe. The API only receives a payment method ID.

### Client

| Part | Role |
|---|---|
| `src/AppContent.jsx` | Holds the signed-in user, all routes, and the role checks that protect them |
| `src/pages/` | One component per page, with `admin/` and `faculty/` subfolders |
| `src/components/` | Shared pieces such as the map, checkout and chatbot |
| `src/utils/api.js` | The only place that calls the API. It adds the login token to each request |
| `src/utils/pricing.js` | Prices shown before booking. It mirrors the server's rules |

### Server

`server.js` sets up the middleware, connects the routes and starts the scheduled jobs. A request passes through these layers:

```mermaid
flowchart LR
    Request --> CORS --> JSON["JSON parser"] --> Auth["middleware/auth.js<br/>token and role checks"] --> Routes["routes/<br/>business logic"]
    Routes --> Utils["utils/<br/>pricing, capacity, expiry"]
    Routes --> Services["services/<br/>email, Claude, buildings"]
    Routes --> Models["models/<br/>Mongoose schemas"]
    Utils --> Models
    Models --> DB[(MongoDB)]
```

- **Business logic lives in the route files.** There is no separate controller layer.
- **Sign-in** returns a JWT, and roles are `student`, `faculty`, `visitor` and `admin`.
- **The Stripe webhook** is registered before the JSON parser, because checking its signature needs the raw request body.
- **Expired permits and reservations** are updated when the server starts and every 24 hours. Reservations are also checked whenever a user opens their list.

### How a booking works

```mermaid
sequenceDiagram
    actor User
    participant Client
    participant Stripe
    participant API
    participant DB as MongoDB
    User->>Client: Choose a lot and enter a card
    Client->>Stripe: Card details
    Stripe-->>Client: Payment method ID
    Client->>API: POST /api/reservations
    API->>DB: Load the lot and the user's permits
    API->>API: Work out the price
    API->>DB: Take one space, only if any are left
    alt Lot is full
        API-->>Client: 400, nothing charged
    else Space taken
        API->>Stripe: Charge the card (if not free)
        API->>DB: Save the reservation (and permit, for permit lots)
        API-->>Client: 201 Booked
    end
```

- **No overbooking:** checking for a space and taking it is a single database update (`utils/lotCapacity.js`), so two people can't get the last space.
- **Failures are undone:** if a step fails after the space is taken, the API releases the space and refunds the card.
- **The server sets the price** (`utils/pricing.js`), whatever the client sends.
- **Limits:** a reservation can last up to 7 days, and you can have one active reservation at a time.
- **Extending** follows the same rules as booking. Paid time needs a card, and weekdays in a permit lot need a valid permit.

| Lot type | Price |
|---|---|
| Any lot | Free on weekends, or with a permit the lot accepts |
| Metered | Hourly rate, 7 AM to 7 PM on weekdays |
| Other hourly | Hourly rate, at any time on weekdays |
| Permit | Semester rate, which includes the permit. With any valid permit, free if you arrive before 7 AM or after 4 PM |

### Data model

```mermaid
erDiagram
    USER ||--o{ CAR : owns
    USER ||--o{ RESERVATION : makes
    USER ||--o{ PERMIT : holds
    USER ||--o{ TICKET : receives
    USER ||--o{ EVENT_REQUEST : submits
    USER ||--o{ NOTIFICATION : gets
    LOT ||--o{ RESERVATION : "is booked by"
    LOT |o--o{ EVENT_REQUEST : hosts
    CAR ||--o{ RESERVATION : "is used for"
    PERMIT |o--o{ RESERVATION : covers
    PERMIT_TYPE |o--o{ PERMIT : describes
```

`Lot.availableSpaces` is a running count of free spaces. Any code that takes or frees a space has to update it.

### Main technologies

| Area | Tools |
|---|---|
| Client | React 18, React Router, Vite, Tailwind CSS 4, Axios, Mapbox (`react-map-gl`), Recharts, Stripe Elements |
| Server | Express, Mongoose, JSON Web Tokens, bcryptjs, express-validator, Stripe, PDFKit, Anthropic SDK |
| Tests | Jest, Supertest, MongoDB Memory Server, Cypress |

## Project structure

```
parkwise/
├── client/
│   ├── src/
│   │   ├── components/     # Shared UI
│   │   ├── pages/          # Pages, with admin/ and faculty/
│   │   ├── utils/          # API calls, pricing, campus map data
│   │   ├── AppContent.jsx  # Routes and sign-in state
│   │   └── main.jsx        # Entry point
│   └── .env.example
├── server/
│   ├── config/             # Database and Stripe setup
│   ├── data/               # Campus lots and buildings
│   ├── middleware/         # Token and role checks
│   ├── models/             # Mongoose schemas
│   ├── routes/             # API endpoints
│   ├── scripts/            # Manual tools
│   ├── services/           # Email, Claude, building lookup
│   ├── tests/              # Jest tests and the concurrency script
│   ├── utils/              # Pricing, capacity, expiry, notifications
│   ├── server.js           # Entry point
│   └── .env.example
├── cypress/                # End-to-end tests
└── docs/screenshots/       # Images used in this README
```

To put the app online, follow [VERCEL_DEPLOYMENT.md](VERCEL_DEPLOYMENT.md). The `HEROKU_*.md` files describe an old deployment and aren't needed. For more on the chatbot, see [CHATBOT_FEATURE.md](CHATBOT_FEATURE.md) and [CLAUDE_SETUP.md](CLAUDE_SETUP.md).

## Testing

### Server tests

These don't need a running server or your MongoDB. The first run downloads a small in-memory MongoDB.

```bash
cd server
npm test                             # Everything, with a coverage report
npx jest tests/lots.test.js          # One file
```

### End-to-end tests

Start the server and client first, then run these from the project root:

```bash
npm install          # First time only, installs Cypress
npx cypress run      # Or: npx cypress open
```

These tests use the database your server is connected to, and they leave some test accounts behind.

### Concurrency test

This sends many bookings for a small lot at the same moment and checks that it isn't overbooked. Start the server first. It only runs against a local MongoDB, and it removes its test data afterwards.

```bash
cd server
npm run test:concurrency -- --users 20 --capacity 5
```

### Other commands

| Command | Folder | What it does |
|---|---|---|
| `npm run lint` | `client` | Checks the client code with ESLint |
| `npm run build` | `client` | Builds the client into `client/dist` |
| `npm run sync:lots` | `server` | Applies changes in `data/sbuParkingLots.json` to your database |
| `npm run test:claude` | `server` | Checks your Claude API key |

## API reference

All paths start with `http://localhost:8080`. Send the login token as `Authorization: Bearer <token>`.

**Access:** 🌐 anyone, 👤 signed in, 🎓 faculty, 🔒 admin

### Accounts

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/api/register` | 🌐 | Create an account |
| POST | `/api/login` | 🌐 | Sign in and get a token |
| POST | `/api/forgot-password` | 🌐 | Request a password reset |
| POST | `/api/reset-password` | 🌐 | Set a new password |
| GET, PUT | `/api/user/profile` | 👤 | View or update your profile |
| PUT | `/api/user/change-password` | 👤 | Change your password |
| GET | `/api/user/activity` | 👤 | Recent account activity |
| GET | `/api/user/billing-history` | 👤 | Payments and refunds |
| GET | `/api/user/receipt/:id/pdf` | 👤 | Download a receipt |
| GET, POST | `/api/user/payment-methods` | 👤 | List or save cards |
| DELETE | `/api/user/payment-methods/:paymentMethodId` | 👤 | Remove a card |
| PUT | `/api/user/payment-methods/:paymentMethodId/default` | 👤 | Set the default card |
| GET | `/api/user/notifications` | 👤 | List notifications |
| PUT | `/api/user/notifications/read-all` | 👤 | Mark all as read |
| PUT | `/api/user/notifications/:notificationId/read` | 👤 | Mark one as read |
| DELETE | `/api/user/notifications/:notificationId` | 👤 | Delete one |
| GET, PUT | `/api/user/notification-preferences` | 👤 | View or change preferences |

### Lots and reservations

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/lots`, `/api/lots/:id` | 🌐 | List lots or view one |
| POST | `/api/lots` | 🔒 | Add a lot |
| PUT, DELETE | `/api/lots/:id` | 🔒 | Update or delete a lot |
| PATCH | `/api/lots/:id/status` | 🔒 | Set a lot's status |
| GET | `/api/reservations`, `/api/reservations/:id` | 👤 | List your reservations or view one |
| POST | `/api/reservations` | 👤 | Book a space |
| POST | `/api/reservations/:id/extend` | 👤 | Extend a reservation |
| POST | `/api/reservations/:id/cancel` | 👤 | Cancel and refund |

### Vehicles, permits and citations

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET, POST | `/api/cars` | 👤 | List or add vehicles |
| GET | `/api/cars/primary` | 👤 | Your main vehicle |
| PUT, DELETE | `/api/cars/:id` | 👤 | Update or remove a vehicle |
| GET | `/api/permits`, `/api/permits/:id` | 👤 | List permits or view one |
| POST | `/api/permits` | 🔒 | Create a permit |
| PUT, DELETE | `/api/permits/:id` | 🔒 | Update or delete a permit |
| GET | `/api/permit-types/public` | 🌐 | List permit types on offer |
| GET, POST | `/api/permit-types` | 🔒 | List all or add a permit type |
| GET, PUT, DELETE | `/api/permit-types/:id` | 🔒 | Manage a permit type |
| GET | `/api/user/tickets` | 👤 | Your citations |
| POST | `/api/user/tickets/:ticketId/pay` | 👤 | Pay a citation |
| GET, POST | `/api/admin/tickets` | 🔒 | List or issue citations |
| GET, PUT, DELETE | `/api/admin/tickets/:ticketId` | 🔒 | Manage a citation |

### Events, contact and chatbot

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/api/event-parking` | 🎓 | Request event parking |
| GET | `/api/event-parking/my-requests` | 🎓 | Your requests |
| GET | `/api/event-parking/available-lots` | 🎓 | Lots you can request |
| GET | `/api/event-parking`, `/api/event-parking/:requestId` | 🎓 🔒 | List requests or view one |
| PUT | `/api/event-parking/:requestId/status` | 🔒 | Approve or deny a request |
| POST | `/api/contact` | 🌐 | Send a message |
| GET | `/api/contact`, `/api/contact/count`, `/api/contact/:id` | 🔒 | Read messages |
| PUT | `/api/contact/:id` | 🔒 | Update a message |
| POST | `/api/contact/:id/followup` | 🔒 | Reply to a message |
| POST | `/api/chatbot/chat` | 👤 | Ask the chatbot |
| GET | `/api/chatbot/stats` | 👤 | Your counts for the chatbot |

### Admin

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/admin/pending-users` | 🔒 | Accounts waiting for approval |
| PUT | `/api/admin/approve-user/:userId` | 🔒 | Approve an account |
| GET | `/api/admin/users` | 🔒 | List users |
| GET, PUT, DELETE | `/api/admin/users/:userId` | 🔒 | Manage a user |
| PUT | `/api/admin/users/:userId/toggle-status` | 🔒 | Activate or deactivate a user |
| PUT | `/api/admin/users/:userId/change-role` | 🔒 | Change a user's role |
| GET | `/api/admin/reservations`, `/api/admin/reservations/count` | 🔒 | All reservations |
| GET | `/api/statistics/revenue` | 🔒 | Revenue figures |
| GET | `/api/statistics/revenue/report/pdf`, `.../csv` | 🔒 | Download a revenue report |

## Troubleshooting

| Problem | Fix |
|---|---|
| `JWT_SECRET is not set` | Create `server/.env` and set `JWT_SECRET`. |
| `MongoDB connection error` | Check that MongoDB is running, and that `MONGODB_URI` is `mongodb://localhost:27017/parkwise`. |
| Port 8080 is busy | The server moves to the next free port, but the client still uses 8080. Stop the other program, or update `VITE_REACT_APP_API_URL` in `client/.env`. |
| `CORS blocked request` | Open the client at `http://localhost:5173`, or set `CLIENT_URL` to the address you use. |
| "Account is pending approval" | Sign in as the admin and approve the account. |
| Forgot your password | Email is off, so request a reset and open the link printed in the server's terminal. |
| A change to `.env` has no effect | Restart the server or client. |

## License

MIT. See [LICENSE.md](LICENSE.md).
