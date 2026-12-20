# Incident & Near-Miss Tracker

A MERN-stack web application for reporting, tracking and reviewing workplace safety incidents and near-misses.

## Problem

Workplaces often log safety incidents on paper or in scattered spreadsheets, so issues get lost, nobody knows their status, and patterns go unnoticed. This app gives teams one place to report incidents, move them through investigation to closure, and see what is happening by severity and status.

## Features

- User registration and login with JWT authentication
- Report an incident or near-miss (title, description, type, severity, location)
- List incidents with filters (severity, status, type), keyword search and pagination
- View, edit and update the status of an incident (Open, Investigating, Closed)
- Owner-only deletion
- Dashboard with counts by severity, status and type `TODO: confirm once built`
- Input validation and consistent JSON error responses

## Tech Stack

| Layer | Technology |
|---|---|
| Database | MongoDB (Atlas), Mongoose |
| Backend | Node.js, Express.js, express-validator, bcryptjs, jsonwebtoken |
| Frontend | React (Vite), React Router, Axios |
| Testing | Jest, Supertest |
| AI tool | Code0 VS Code extension |

## Architecture

```
incident-near-miss-tracker/
├── client/                 # React (Vite) frontend
│   └── src/
│       ├── components/
│       ├── context/        # AuthContext
│       ├── pages/
│       └── services/       # API calls (axios)
├── server/
│   ├── src/
│   │   ├── config/         # database connection
│   │   ├── models/         # User, Incident
│   │   ├── routes/
│   │   ├── controllers/
│   │   ├── middlewares/    # auth, error handler
│   │   ├── app.js          # Express app (no listen, so tests can import it)
│   │   └── server.js       # connects to DB and starts the server
│   └── tests/
└── CODE0_LOG.md            # development log of Code0 usage
```

Request flow: route, then validation and auth middleware, then controller, then Mongoose model. Any error goes to a central error handler that returns `{ message, errors }`.

## API Overview

| Method | Route | Purpose | Auth |
|---|---|---|---|
| POST | `/api/auth/register` | Create an account, returns a JWT | No |
| POST | `/api/auth/login` | Log in, returns a JWT | No |
| POST | `/api/incidents` | Create an incident | Yes |
| GET | `/api/incidents` | List with `severity`, `status`, `type`, `q`, `page`, `limit` | Yes |
| GET | `/api/incidents/:id` | Get one incident | Yes |
| PUT | `/api/incidents/:id` | Update an incident | Yes |
| DELETE | `/api/incidents/:id` | Delete (reporter only, 403 otherwise) | Yes |
| GET | `/api/incidents/stats` | Dashboard counts `TODO: confirm once built` | Yes |

## Setup and Installation

**Prerequisites:** Node.js 20 or newer (developed on Node 26.15), npm, Git, and a MongoDB Atlas account (free tier is enough).

```bash
git clone https://github.com/AbhijitPatill/incident-near-miss-tracker.git
cd incident-near-miss-tracker

# backend
cd server
npm install
cp .env.example .env     # on Windows PowerShell: Copy-Item .env.example .env

# frontend
cd ../client
npm install
```

Edit `server/.env`:

```
PORT=5000
MONGO_URI=<your MongoDB connection string, ending in /incident-tracker>
MONGO_URI_TEST=<a second connection string, ending in /incident-tracker-test>
JWT_SECRET=<a long random string>
```

Generate a secret with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## Running the Application

Open two terminals.

```bash
# terminal 1: API on http://localhost:5000
cd server
npm run dev

# terminal 2: React app on http://localhost:5173
cd client
npm run dev
```

Health check: `http://localhost:5000/api/health` returns `{"status":"ok"}`.

## Running the Tests

```bash
cd server
npm test -- --runInBand
```

The suite currently has 17 tests (9 authentication, 8 incident CRUD). The incident tests run against a separate database named `incident-tracker-test` using `MONGO_URI_TEST`. The test file refuses to run unless that URI contains `incident-tracker-test`, so tests can never touch real data. `TODO: update the count after the stats and frontend tests`

## Screenshots

`TODO: add screenshots of Login, Incident list, Report form, Incident detail and Dashboard, plus a link to a short demo video.`

## AI Development Experience (Code0)

I used the Code0 VS Code extension in its plan-and-approve mode: Code0 proposes a plan and a file list, I review it, approve it onto a separate branch, then verify the result myself before merging. The full log with prompts and outcomes is in [CODE0_LOG.md](CODE0_LOG.md).

### Specific tasks where I used Code0

1. **Incident model.** Code0 generated the Mongoose schema with enums, defaults and timestamps. I checked every field against my spec and ran my own script to confirm trimming, the default status and enum rejection. I also noticed a Mongoose deprecation warning for `validateSync()`.
2. **User authentication API.** Code0 built the User model with bcrypt hashing, register and login endpoints, JWT middleware and 9 tests. I reviewed the file list before approving and checked that passwords are never returned and that login gives one generic message for unknown email and wrong password. Code0's own security review added a 72-byte password limit to prevent bcrypt truncation. I accepted the 409 and email-enumeration trade-off and kept login throttling out of scope.
3. **Incident CRUD API.** Code0 built the controller, routes, validation, regex-escaped search, filtering, pagination and owner-only delete. I checked that `reportedBy` is set from the token, never from the request body.
4. **Debugging a test failure.** The incident tests failed in Jest with a MongoDB driver handshake error while a plain Node script connected fine to the same in-memory server. I ruled out package versions, the MongoDB binary version and the Node version (the same failure under Node 22). Code0 then moved the tests to a separate Atlas test database with a safety guard.
5. `TODO: add the dashboard stats endpoint or a frontend task once done, with what you verified.`

## Known Limitations

- No rate limiting on login, so password guessing is not throttled.
- Registering with an existing email returns 409, which reveals that the address is registered.
- The JWT is kept in `localStorage`, which is simple but exposed to XSS. `TODO: confirm once the frontend is built`
- Tests need internet access and a `MONGO_URI_TEST` value, because `mongodb-memory-server` failed under Jest on my machine.
- No email notifications, file attachments or role-based permissions.
- `TODO: add anything else you find while testing.`