# ADR-0007: Cloud deployment provider and environment configuration

- **Status:** Accepted
- **Date:** 2026-12-10
- **Proposed by:** Ali Dahouk
- **Deciders:** Eduard Velasco, Ali Dahouk, Valentina Maza
- **Requirements:** C-28, C-29, C-31, FR-25, NFR-02, NFR-06

## Context

The backend must be delivered as a production-ready, single deployable NestJS service organized in modules — not microservices — reachable over the public internet (C-28, C-29) and served exclusively over HTTPS (NFR-06f). It uses PostgreSQL through Prisma and hashes passwords with Argon2id (ADR-0002), which relies on native Node.js bindings. No credentials or secrets may live in the repository (NFR-06e), including the database connection string, the JWT signing secret and the initial `ADMIN` account (ADR-0006).

As an academic project with zero infrastructure budget, both the API host and the managed PostgreSQL database must operate reliably on free tiers without requiring a credit card, while remaining easy to swap if a low-level infrastructure detail changes before the defense (C-31, NFR-02). Free tiers commonly suspend idle instances or pause databases, so the deployment strategy must explicitly account for cold starts and keep the service responsive during testing, grading and the live defense.

## Decision

Deploy the API as a single web service on **Render (Free tier)** connected to a decoupled **Neon (Free tier)** managed PostgreSQL database, with automated deployment from `main`, explicit environment variables, contract-documented health endpoints under `/api/v1` and compile-time URL injection in `hexablock-app`.

### 1. API hosting: Render (Free Web Service)

- **Single modular service (C-29):** One Render Web Service runs the compiled NestJS application on Node.js LTS (native Node runtime or Dockerfile), fully supporting native addons such as `argon2`.
- **HTTPS only (NFR-06f):** Render provisions and renews TLS certificates automatically on `*.onrender.com` and redirects plain HTTP traffic to HTTPS. The API trusts the reverse proxy headers (`trust proxy`) when needed and never exposes an unencrypted production endpoint.
- **Free-tier limits and spin-down analysis:** Render provides 750 free instance hours per month (512 MB RAM, 0.1 CPU) with no credit card required (limits verified 2026-11-28). However, Free Web Services spin down after **15 minutes of inactivity**, causing a **30–50 second cold start** on the next incoming request.
- **Cold-start mitigation:**
  - Expose an unauthenticated, lightweight `GET /api/v1/health` endpoint (see §4) configured as Render's **Health Check Path** (`/api/v1/health`).
  - Configure **UptimeRobot** to ping `GET /api/v1/health` **every 5 minutes**. This keep-alive monitor is **mandatory from project delivery through the end of the evaluation period** — not only before the live defense — because external evaluators may test the delivered app at any time. Because a 31-day month has 744 hours, one continuously warm service stays within Render's 750 free monthly hours.
  - Database connectivity is verified after every production rollout by CI via `GET /api/v1/health/ready` (and checked manually before delivery notification and the live defense).

### 2. Managed PostgreSQL: Neon (Free Tier)

- **Decoupled database (C-31, NFR-02):** Hosting PostgreSQL on Neon instead of coupling it to the compute provider keeps persistence independent of the web host. Changing the database provider requires updating only connection environment variables, with zero changes to domain or application code.
- **Free-tier behavior (verified 2026-11-28):** Neon offers a permanent free tier with 0.5 GB storage, 191.9 compute hours per month, no credit card requirement, no 30-day database expiration and no 7-day manual project pause. Compute scales to zero after 5 minutes of inactivity and resumes automatically in ~0.5–1 second on the first query.
- **Encrypted connection via environment variables:** Prisma connects over TLS (`sslmode=require`) using two environment variables:
  - `DATABASE_URL`: Neon pooled connection string (PgBouncer) for runtime queries.
  - `DIRECT_URL`: Neon direct connection string for `prisma migrate deploy`, which requires non-pooled advisory locks.

### 3. Deployment strategy from `main`

- **Automated deploy from `main`:** Merges into `main` (which is protected and requires green CI per C-03 and C-13) trigger the `deploy` job in `.github/workflows/ci.yml` once all CI checks pass. Render's native **Auto-Deploy** is set to **Off** so production only rolls out after CI succeeds.
- **Primary release sequence (GitHub Actions `deploy` job + Render deploy hook):**
  1. **Migrations (GitHub Actions):** Run `npx prisma migrate deploy` using `DATABASE_URL` and `DIRECT_URL` stored in the `production` GitHub Actions environment secrets. Production never uses `prisma db push` or automatic schema synchronization (consistent with ADR-0002).
  2. **Idempotent seeding (GitHub Actions):** Run `npm run db:seed` immediately after migrations using `DATABASE_URL`, `ADMIN_EMAIL`, `ADMIN_USERNAME`, and `ADMIN_PASSWORD` from the `production` GitHub Actions environment secrets. The seed script must be safe to run on every deploy and perform three idempotent actions:
     - **Game catalog (`games`):** Upsert the registered variants (`hexa-lines`, `hexa-fit`, `hexa-sort`, `hexa-merge`) and their progress modes.
     - **Level definitions (`levels/`):** Read all JSON files from the repository's `levels/` directory (the single source of truth). Insert levels that do not yet exist in the database, and update an existing level **only when** the file's `version` is strictly greater than the `version` currently stored in PostgreSQL. This guarantees that higher-version level updates submitted by an `ADMIN` via `PUT` are never overwritten by a redeploy.
     - **Initial `ADMIN` account (ADR-0006):** Read `ADMIN_EMAIL`, `ADMIN_USERNAME` and `ADMIN_PASSWORD` from environment variables. If no user with `ADMIN_EMAIL` exists, hash the password with Argon2id and insert the user with role `ADMIN`. If the account already exists, leave it unchanged.
  3. **Trigger Render deploy:** After migrations and seeding succeed, the workflow triggers Render's deploy hook URL (`RENDER_DEPLOY_HOOK_URL`, stored in the `production` GitHub Actions environment secrets). Render runs the Build Command (`npm ci --include=dev && npm run build`, where `postinstall` executes `prisma generate`) and starts only the NestJS server via Start Command `npm run start:prod` (`node dist/main` bound to `0.0.0.0` on `PORT`), with Render's Health Check Path set to `/api/v1/health`.
  4. **Post-deploy readiness verification (GitHub Actions):** The `deploy` job waits 60 seconds for Render to begin rolling out and then polls `GET https://hexablock-api-200z.onrender.com/api/v1/health/ready` every 15 seconds for up to 10 minutes, failing the job if HTTP `200` is not returned.
- **Why migrations and seeding run in GitHub Actions rather than Render's `startCommand`:** Render's native `preDeployCommand` is a paid-tier feature. Running `npx prisma migrate deploy` and `npm run db:seed` in GitHub Actions keeps Render's Start Command limited to `npm run start:prod`, avoiding extra database/migration latency on top of Render's 30–50 second cold start if the instance ever wakes from spin-down.

### 4. Production environment variables and health endpoints

All secrets are stored exclusively in Render's environment variable dashboard and GitHub Actions secrets — never committed to Git (NFR-06e). The repository ships only a `.env.example` file with non-sensitive placeholder formats.

| Variable         | Secret | Purpose                                                            | Example / format                                                                |
| ---------------- | ------ | ------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| `NODE_ENV`       | No     | Runtime mode                                                       | `production`                                                                    |
| `PORT`           | No     | Listening port (injected by Render)                                | `10000` (local default: `3000`)                                                 |
| `DATABASE_URL`   | Yes    | Pooled PostgreSQL TLS URL for Prisma runtime                       | `postgresql://user:pass@ep-host-pooler.region.aws.neon.tech/db?sslmode=require` |
| `DIRECT_URL`     | Yes    | Direct PostgreSQL TLS URL for Prisma migrations                    | `postgresql://user:pass@ep-host.region.aws.neon.tech/db?sslmode=require`        |
| `JWT_SECRET`     | Yes    | HMAC signing key for access tokens (min. 32 random bytes)          | `<generated-256-bit-secret>`                                                    |
| `JWT_EXPIRES_IN` | No     | Access token lifetime                                              | `7d`                                                                            |
| `ADMIN_EMAIL`    | Yes    | Email for initial `ADMIN` seed account                             | `admin@example.com`                                                             |
| `ADMIN_USERNAME` | No     | Public username for initial `ADMIN` account                        | `hexablock_admin`                                                               |
| `ADMIN_PASSWORD` | Yes    | Password for initial `ADMIN` account (12–128 chars, NFR-06b)       | `<generated-passphrase>`                                                        |
| `CORS_ORIGINS`   | No     | Comma-separated allowed origins (for browser clients / Swagger UI) | `https://<service>.onrender.com`                                                |

**Health endpoints (contract-first, ADR-0004 & FR-25):**

Both health endpoints will be added to `docs/openapi.yaml` before implementation (ADR-0004) under the versioned `/api/v1` base path (`/api/v1/health` and `/api/v1/health/ready`), and both use the standard **FR-25** JSON success and error envelopes (no contract exception is introduced):

- `GET /api/v1/health` (**liveness**): Public, lightweight endpoint returning `200 OK` in the FR-25 success envelope (`{ "success": true, "data": { "status": "ok" }, "meta": { "timestamp": "..." } }`) with **no database query**. Configured as Render's Health Check Path and targeted every 5 minutes by UptimeRobot so Render stays warm without waking Neon or exhausting Neon's 191.9 monthly compute hours.
- `GET /api/v1/health/ready` (**readiness**, on-demand check): Public endpoint that executes a lightweight database check (`SELECT 1`) and returns `200 OK` in the FR-25 success envelope (`{ "success": true, "data": { "status": "ready", "database": "up" }, "meta": { "timestamp": "..." } }`) when PostgreSQL is reachable, or `503 Service Unavailable` in the FR-25 error envelope (`{ "success": false, "error": { "code": "SERVICE_UNAVAILABLE", "message": "...", "details": [] }, "meta": { "timestamp": "..." } }`) otherwise. Used by the CI `deploy` job for post-deploy readiness verification and for pre-defense checks, never for continuous keep-alive polling.

### 5. Base URL configuration in `hexablock-app`

- `hexablock-app` receives the API base URL at compile/run time via Dart environment defines:
  - Production builds (GitHub Release APK and iOS installation): `flutter build apk --release --dart-define=API_BASE_URL=https://<service>.onrender.com`.
  - Local development: `flutter run --dart-define=API_BASE_URL=http://localhost:3000` (or `http://10.0.2.2:3000` for Android emulators).
- Release builds reject non-HTTPS `API_BASE_URL` values to uphold NFR-06f.
- **No secrets in the client (NFR-06e):** The API base URL is public configuration. No API keys, signing secrets or admin credentials are embedded in `hexablock-app`; authenticated calls rely solely on the per-user JWT persisted in `flutter_secure_storage`.
- **Backend portability (C-31, NFR-02):** Pointing the mobile client at a different compatible backend requires only passing a different `API_BASE_URL` at build time, with no code changes in the engine, use cases or UI.

## Alternatives considered

| Option (Compute + DB)                        | Free-tier limits                                            | Managed PostgreSQL                                     | Cold start / spin-down                                     | Why not                                                                                                                                             |
| -------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------ | ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Render Web Service + Render PostgreSQL**   | 750 h/mo web; no credit card                                | Free Postgres expires and is **deleted after 30 days** | Web spins down after 15 min (~30–50 s)                     | A 30-day database expiration risks data loss during the semester and defense window.                                                                |
| **Render Web Service + Supabase PostgreSQL** | 750 h/mo web; 500 MB DB; no credit card                     | Permanent, but **pauses after 7 days** of inactivity   | Requires manual dashboard unpause if DB pauses; web 15 min | Risk of silent DB suspension if inactive for a week, plus bundled Auth/Storage features we do not use (ADR-0002).                                   |
| **Koyeb (Free Nano) + Neon**                 | 1 Nano instance (512 MB RAM, 0.1 vCPU)                      | External (Neon) or limited free DB compute             | Scales to zero on inactivity (~5–15 s)                     | Tighter region/verification constraints and less straightforward NestJS + pre-deploy migration workflow than Render.                                |
| **Railway (Trial / Free)**                   | One-time USD 5 / 30-day trial credit (then USD 1/mo credit) | Included while credits last                            | Always-on while credits remain                             | Trial credit is temporary; running NestJS + PostgreSQL continuously exhausts free credits and requires upgrading to the paid Hobby plan (USD 5/mo). |
| **Fly.io + Neon/Supabase**                   | Pay-as-you-go; **requires credit card** for new accounts    | No free managed PostgreSQL (self-managed app)          | Fast auto-stop/start (~1–5 s)                              | Mandatory credit card barrier and higher operational overhead for managing PostgreSQL.                                                              |
| **Vercel / Cloudflare Workers + Neon**       | Generous serverless invocations                             | External (Neon)                                        | Per-function cold starts                                   | Serverless/edge runtimes clash with a stateful-boot NestJS monolith and native C++ addons (`argon2`), adding adapter complexity.                    |

## Consequences

- **Easier:**
  - Zero-cost, credit-card-free public HTTPS deployment reachable by Android and iOS builds from any network (C-28, NFR-06f).
  - Clean separation between compute (Render) and database (Neon) validates low-level portability (C-31, NFR-02).
  - Running `npx prisma migrate deploy` and `npm run db:seed` in the GitHub Actions `deploy` job after CI keeps Render's Start Command (`npm run start:prod`) lean and prevents migration overhead from adding to Render's 30–50 second cold start.
- **Harder / trade-offs:**
  - Render's 15-minute spin-down introduces a 30–50 second delay on the first request after idle periods if the mandatory keep-alive monitor is paused or interrupted.
  - Neon's 191.9 monthly compute hours (verified 2026-11-28) require discipline: continuous keep-alive monitors must target `GET /api/v1/health` (no SQL), never `GET /api/v1/health/ready` or API data endpoints.
  - Because migrations and seeding run in GitHub Actions rather than Render's paid `preDeployCommand`, database and `ADMIN_*` secrets must be maintained in GitHub Actions Secrets alongside Render's runtime environment variables (and both scripts must remain strictly idempotent).
- **What we must keep true:**
  - Never commit `.env` files, connection strings, JWT secrets or `ADMIN` credentials (NFR-06e).
  - Add `GET /api/v1/health` and `GET /api/v1/health/ready` to `docs/openapi.yaml` with FR-25 envelopes before implementing them (ADR-0004, FR-25).
  - Keep `GET /api/v1/health` free of database calls so keep-alive pings do not consume Neon compute hours.
  - Keep UptimeRobot active on `GET /api/v1/health` (every 5 minutes) continuously from project delivery until grading finishes, and verify `GET /api/v1/health/ready` via the CI `deploy` job and prior to delivery submission and the defense.
  - Configure the HTTP client in `hexablock-app` with a timeout greater than Render's 30–50 second cold start (or retry with backoff) so requests still succeed if an instance ever wakes from spin-down (linked with `hexablock-app` ADR-0009).
  - Keep the deployed production base URL (`https://hexablock-api-200z.onrender.com/api/v1`) and Swagger UI link (`https://hexablock-api-200z.onrender.com/api/docs`) documented in `README.md` and `docs/openapi.yaml`.

## History of the decision

Each line is a change of course after the proposal; the text above describes the final state.

- **2026-11-28 — proposed** ([#28](https://github.com/hexablock-ucab/hexablock-api/pull/28)): Render for the service and Neon for PostgreSQL, with migrations and seed run by the CI before the deploy hook.
- **2026-12-10 — start command** ([#41](https://github.com/hexablock-ucab/hexablock-api/pull/41)): the README documented Render running `prisma migrate deploy` and the seed in its start command, with Render deploying every push to `main` by itself. That contradicted this ADR: a failing CI would not have stopped a deploy, and every cold start would have run the seed.
- **2026-12-10 — deploy behind the CI** ([#48](https://github.com/hexablock-ucab/hexablock-api/pull/48)): the `deploy` job of `ci.yml` runs only after the quality checks, migrates, seeds, calls the deploy hook and polls `/api/v1/health/ready`; Render's auto-deploy is off and its start command is `npm run start:prod`.
- **2026-12-10 — accepted**, with the keep-alive monitor of section 1 as a condition of delivery.

## References

- [Requirements Catalog](../requirements.md) — C-28, C-29, C-31, FR-25, NFR-02, NFR-06
- [ADR-0002: NestJS (TypeScript) and PostgreSQL for the backend](0002-nestjs-and-postgresql.md)
- [ADR-0004: Contract-first API with a generic model by gameId](0004-contract-first-generic-gameid-model.md)
- [ADR-0006: Only an ADMIN creates or changes levels](0006-admin-only-level-changes.md)
- `hexablock-app` ADR-0009 (offline play and synchronization — client timeout/retry behavior)
- Render Free Web Services documentation: https://render.com/docs/free
- Neon Free Tier & Prisma connection guide: https://neon.tech/docs/guides/prisma
- Prisma `migrate deploy` documentation: https://www.prisma.io/docs/orm/prisma-migrate/workflows/development-and-production
