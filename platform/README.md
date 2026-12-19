# DevIdentity

DevIdentity is a multi-user developer profile publishing application. Visitors can register, edit a private draft, preview it and publish a shareable page at `/u/username`. Published profiles are publicly readable. The original developer landing page and theme controls remain available at `/`.

## Architecture

Express serves the existing HTML, CSS and browser JavaScript alongside a same-origin REST API. PostgreSQL stores users, profiles, ordered skills, social links and expiring sessions. Server-rendered public pages include profile-specific titles and Open Graph metadata. The frontend requires no build step.

```text
server/
  index.js           HTTP application and public routes
  routes.js          REST routing and rate limiting
  controllers.js     Request handlers
  validation.js      Input schemas
  auth-service.js    Password hashing and authentication
  sessions.js        Session cookies and CSRF protection
  profile-service.js Profile transactions and publishing
  public-page.js     Escaped public HTML and metadata
  db.js              PostgreSQL pool and transactions
  migrate.js         Migration runner
  migrations/        Versioned SQL
css/                 Existing design tokens and account styles
js/                  Theme, account and profile interactions
app.html             Account workspace
index.html           Existing landing page
tests/               API and Chromium checks
```

## Run locally

Install Node.js 24 and PostgreSQL 16 or later. Docker Compose can provide the local database.

```sh
npm ci
docker compose up -d db
```

Copy `.env.example` to `.env`. The example database password is for local development only. If using an existing PostgreSQL server, create a database and set `DATABASE_URL` to its connection string.

```sh
npm run migrate
npm start
```

Open [http://localhost:3000](http://localhost:3000), then choose **Accounts**. Register, edit the profile, save and publish. The dashboard provides the public link. Keep the server and database running. Use the exact origin configured in `APP_ORIGIN`.

On Windows, after configuring the database and installing dependencies, you can also double-click `Launch DevIdentity.cmd`. It applies pending migrations and starts the application.

## Configuration

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string, including provider-required TLS settings |
| `APP_ORIGIN` | Exact browser origin, such as `http://localhost:3000` |
| `PORT` | HTTP listening port, default 3000 |
| `NODE_ENV` | Set to `production` for secure cookies and production headers |
| `TRUST_PROXY` | Number of trusted proxy hops, default 0 |

Keep `.env` private. Do not put credentials in source control. Production requires an HTTPS origin. Configure proxy trust to match the hosting topology.

## Data and migrations

Users have unique normalized email addresses and usernames. Each user owns one profile. Skills and social links reference the profile with cascading foreign keys. Sessions store SHA-256 hashes of random tokens and expiry times. Passwords are hashed with bcrypt at cost 12.

Run `npm run migrate` before starting a new deployment. The runner applies SQL files in order inside a transaction and records applied filenames. Add a new numbered migration for future schema changes. Back up the database before production migrations.

## API

Successful responses use `{ "data": ... }`. Errors use `{ "error": { "message": "...", "fields": ... } }` with an appropriate HTTP status.

| Method | Path | Purpose |
| --- | --- | --- |
| POST | /api/auth/register | Create account and session |
| POST | /api/auth/login | Sign in with identifier and password |
| POST | /api/auth/logout | End the current session |
| GET | /api/auth/me | Return the current profile |
| GET | /api/profile/me | Read the owned profile |
| PUT | /api/profile/me | Replace editable profile fields, skills and links |
| PUT | /api/profile/me/skills | Replace the ordered string array of skills |
| PUT | /api/profile/me/social-links | Replace the platform and URL array |
| POST | /api/profile/me/publish | Publish a complete profile |
| POST | /api/profile/me/unpublish | Remove public access |
| GET | /api/profiles/:username | Read a published profile |
| GET | /u/:username | Render the public page |
| GET | /health | Check database connectivity |

Registration accepts `fullName`, `email`, `username`, `password` and `confirmPassword`. Login accepts `identifier` and `password`. Profile updates accept `fullName`, `username`, `title`, `biography`, `location`, `contactEmail`, `showEmail`, `interests`, `technologies`, `accent`, `skills` and `socialLinks`. Links have `platform` and `url` fields.

Mutating requests require JSON, an `Origin` matching `APP_ORIGIN` and `X-Requested-With: DevIdentity`. Use the session cookie returned by registration or login. The cookie is HTTP-only, SameSite=Lax and Secure in production. Sessions expire after seven days. Public endpoints omit contact email unless the owner opts in. Changing a published username changes its URL.

## Security and limits

Parameterized SQL, server-side validation, escaped HTML, same-origin request checks, rate limiting and security headers protect the application. Only the session owner can modify a profile. Public profiles require a title, biography, location and at least one skill. Initials provide the avatar. The account email remains the login identifier even if the public contact email changes.

Rate limiting is per process. A multi-instance deployment should use a shared rate-limit store. Email verification, password recovery, MFA and abuse reporting are not implemented. Add these before a broad public launch.

## Tests

Use a disposable PostgreSQL database for tests. The API test creates and drops its own random schema. The UI test requires the application migrations to have been applied to the test database and removes its generated test account afterward.

```sh
TEST_DATABASE_URL=postgresql://postgres:postgres@localhost:5432/devidentity npm test
TEST_DATABASE_URL=postgresql://postgres:postgres@localhost:5432/devidentity npm run test:ui
```

On PowerShell, set `$env:TEST_DATABASE_URL` before running the commands. The UI test requires Chrome or Edge. Set `BROWSER_PATH` if necessary. `CHROMIUM_TEST_COMPAT=1` enables restricted-environment browser flags for isolated testing only.

## Public deployment

GitHub Pages serves static files and cannot run this API. Deploy the Node process or Docker image to a Node-capable hosting service and provision managed PostgreSQL. Set the production environment variables, configure HTTPS and run migrations against the production database as a release step. Point a domain at the host if desired. The resulting share URLs use that host, for example `https://your-domain.example/u/username`.

The included Dockerfile builds the application image. The Compose file supplies a local database only. Keep the database private, enable backups and configure provider TLS. A public domain and hosting/database accounts must be provisioned separately.
