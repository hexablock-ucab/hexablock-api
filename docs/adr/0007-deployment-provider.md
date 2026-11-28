# ADR-0007: Cloud deployment provider and environment configuration

- **Status:** Proposed
- **Date:** 2026-11-28
- **Proposed by:** Ali Dahouk
- **Deciders:** Pending (Eduard Velasco, Ali Dahouk, Valentina Maza)
- **Requirements:** C-28, C-29, C-31, NFR-02, NFR-06

## Context

The backend must be delivered as a production-ready, single deployable NestJS service organized in modules — not microservices — reachable over the public internet (C-28, C-29) and served exclusively over HTTPS (NFR-06f). It uses PostgreSQL through Prisma and hashes passwords with Argon2id (ADR-0002), which relies on native Node.js bindings. No credentials or secrets may live in the repository (NFR-06e), including the database connection string, the JWT signing secret and the initial `ADMIN` account (ADR-0006).

As an academic project with zero infrastructure budget, both the API host and the managed PostgreSQL database must operate reliably on free tiers without requiring a credit card, while remaining easy to swap if a low-level infrastructure detail changes before the defense (C-31, NFR-02). Free tiers commonly suspend idle instances or pause databases, so the deployment strategy must explicitly account for cold starts and keep the service responsive during testing, grading and the live defense.

## Decision

Deploy the API as a single web service on **Render (Free tier)** connected to a decoupled **Neon (Free tier)** managed PostgreSQL database, with automated deployment from `main`, explicit environment variables, a database-free liveness endpoint and compile-time URL injection in `hexablock-app`.

### 1. API hosting: Render (Free Web Service)

- **Single modular service (C-29):** One Render Web Service runs the compiled NestJS application on Node.js LTS (native Node runtime or Dockerfile), fully supporting native addons such as `argon2`.
- **HTTPS only (NFR-06f):** Render provisions and renews TLS certificates automatically on `*.onrender.com` and redirects plain HTTP traffic to HTTPS. The API trusts the reverse proxy headers (`trust proxy`) when needed and never exposes an unencrypted production endpoint.
- **Free-tier limits and spin-down analysis:** Render provides 750 free instance hours per month (512 MB RAM, 0.1 CPU) with no credit card required. However, Free Web Services spin down after **15 minutes of inactivity**, causing a **30–50 second cold start** on the next incoming request.
- **Cold-start mitigation:**
  - Expose an unauthenticated, lightweight `GET /health` endpoint (see §4) configured as Render's health check path.
  - Before notifying the professor of the delivery and before the live defense, warm the service by requesting `GET /health` (and verifying `GET /health/ready`).
  - During active testing or grading windows, an external uptime monitor (e.g., UptimeRobot or a scheduled ping every 10–14 minutes) may ping `GET /health` to prevent spin-down. Because a 31-day month has 744 hours, one continuously warm service stays within Render's 750 free monthly hours.

### 2. Managed PostgreSQL: Neon (Free Tier)

- **Decoupled database (C-31, NFR-02):** Hosting PostgreSQL on Neon instead of coupling it to the compute provider keeps persistence independent of the web host. Changing the database provider requires updating only connection environment variables, with zero changes to domain or application code.
- **Free-tier behavior:** Neon offers a permanent free tier with 0.5 GB storage, 191.9 compute hours per month, no credit card requirement, no 30-day database expiration and no 7-day manual project pause. Compute scales to zero after 5 minutes of inactivity and resumes automatically in ~0.5–1 second on the first query.
- **Encrypted connection via environment variables:** Prisma connects over TLS (`sslmode=require`) using two environment variables:
  - `DATABASE_URL`: Neon pooled connection string (PgBouncer) for runtime queries.
  - `DIRECT_URL`: Neon direct connection string for `prisma migrate deploy`, which requires non-pooled advisory locks.

### 3. Deployment strategy from `main`

- **Automated deploy from `main`:** Merges into `main` (which is protected and requires green CI per C-03 and C-13) trigger an automated production deployment — either via Render's GitHub auto-deploy with CI check gating enabled, or via a GitHub Actions workflow calling a Render deploy hook stored in GitHub Secrets after all CI checks pass.
- **Release and startup sequence:**
  1. **Build:** `npm ci && npx prisma generate && npm run build`.
  2. **Migrations:** Execute `npx prisma migrate deploy` before starting the new release. Production never uses `prisma db push` or automatic schema synchronization (consistent with ADR-0002).
  3. **Idempotent seeding:** Execute `npm run seed` after migrations. The seed script must be safe to run on every deploy and perform three idempotent actions:
     - **Game catalog (`games`):** Upsert the registered variants (`hexa-lines`, `hexa-fit`, `hexa-sort`, `hexa-merge`) and their progress modes.
     - **Level definitions (`levels/`):** Read all JSON files from the repository's `levels/` directory (the single source of truth). Insert levels that do not yet exist in the database, and update an existing level **only when** the file's `version` is strictly greater than the `version` currently stored in PostgreSQL. This guarantees that higher-version level updates submitted by an `ADMIN` via `PUT` are never overwritten by a redeploy.
     - **Initial `ADMIN` account (ADR-0006):** Read `ADMIN_EMAIL`, `ADMIN_USERNAME` and `ADMIN_PASSWORD` from environment variables. If no user with `ADMIN_EMAIL` exists, hash the password with Argon2id and insert the user with role `ADMIN`. If the account already exists, leave it unchanged.
  4. **Start:** Launch the NestJS server (`node dist/main.js`) bound to `0.0.0.0` on `PORT`.

### 4. Production environment variables and health endpoints

All secrets are stored exclusively in Render's environment variable dashboard and GitHub Actions secrets — never committed to Git (NFR-06e). The repository ships only a `.env.example` file with non-sensitive placeholder formats.

| Variable | Secret | Purpose | Example / format |
|---|---|---|---|
| `NODE_ENV` | No | Runtime mode | `production` |
| `PORT` | No | Listening port (injected by Render) | `10000` (local default: `3000`) |
| `DATABASE_URL` | Yes | Pooled PostgreSQL TLS URL for Prisma runtime | `postgresql://user:pass@ep-host-pooler.region.aws.neon.tech/db?sslmode=require` |
| `DIRECT_URL` | Yes | Direct PostgreSQL TLS URL for Prisma migrations | `postgresql://user:pass@ep-host.region.aws.neon.tech/db?sslmode=require` |
| `JWT_SECRET` | Yes | HMAC signing key for access tokens (min. 32 random bytes) | `<generated-256-bit-secret>` |
| `JWT_EXPIRES_IN` | No | Access token lifetime | `7d` |
| `ADMIN_EMAIL` | Yes | Email for initial `ADMIN` seed account | `admin@example.com` |
| `ADMIN_USERNAME` | No | Public username for initial `ADMIN` account | `hexablock_admin` |
| `ADMIN_PASSWORD` | Yes | Password for initial `ADMIN` account (12–128 chars, NFR-06b) | `<generated-passphrase>` |
| `CORS_ORIGINS` | No | Comma-separated allowed origins (for browser clients / Swagger UI) | `https://<service>.onrender.com` |

**Health endpoints:**

- `GET /health` (**liveness**): Public, lightweight endpoint returning `200 OK` with `{ "status": "ok" }` and **no database query**. Keeping it free of SQL queries lets Render health checks and optional keep-alive pings keep the web service warm without waking Neon or exhausting Neon's 191.9 monthly compute hours.
- `GET /health/ready` (**readiness**, optional on-demand check): Executes a lightweight database check (`SELECT 1`) and returns `200 OK` when PostgreSQL is reachable (`503 Service Unavailable` otherwise). Used for post-deploy smoke testing and pre-defense verification, not for continuous keep-alive polling.

### 5. Base URL configuration in `hexablock-app`

- `hexablock-app` receives the API base URL at compile/run time via Dart environment defines:
  - Production builds (GitHub Release APK and iOS installation): `flutter build apk --release --dart-define=API_BASE_URL=https://<service>.onrender.com`.
  - Local development: `flutter run --dart-define=API_BASE_URL=http://localhost:3000` (or `http://10.0.2.2:3000` for Android emulators).
- Release builds reject non-HTTPS `API_BASE_URL` values to uphold NFR-06f.
- **No secrets in the client (NFR-06e):** The API base URL is public configuration. No API keys, signing secrets or admin credentials are embedded in `hexablock-app`; authenticated calls rely solely on the per-user JWT persisted in `flutter_secure_storage`.
- **Backend portability (C-31, NFR-02):** Pointing the mobile client at a different compatible backend requires only passing a different `API_BASE_URL` at build time, with no code changes in the engine, use cases or UI.

## Alternatives considered

| Option (Compute + DB) | Free-tier limits | Managed PostgreSQL | Cold start / spin-down | Why not |
|---|---|---|---|---|
| **Render Web Service + Render PostgreSQL** | 750 h/mo web; no credit card | Free Postgres expires and is **deleted after 30 days** | Web spins down after 15 min (~30–50 s) | A 30-day database expiration risks data loss during the semester and defense window. |
| **Render Web Service + Supabase PostgreSQL** | 750 h/mo web; 500 MB DB; no credit card | Permanent, but **pauses after 7 days** of inactivity | Requires manual dashboard unpause if DB pauses; web 15 min | Risk of silent DB suspension if inactive for a week, plus bundled Auth/Storage features we do not use (ADR-0002). |
| **Koyeb (Free Nano) + Neon** | 1 Nano instance (512 MB RAM, 0.1 vCPU) | External (Neon) or limited free DB compute | Scales to zero on inactivity (~5–15 s) | Tighter region/verification constraints and less straightforward NestJS + pre-deploy migration workflow than Render. |
| **Railway (Trial / Free)** | One-time USD 5 / 30-day trial credit (then USD 1/mo credit) | Included while credits last | Always-on while credits remain | Trial credit is temporary; running NestJS + PostgreSQL continuously exhausts free credits and requires upgrading to the paid Hobby plan (USD 5/mo). |
| **Fly.io + Neon/Supabase** | Pay-as-you-go; **requires credit card** for new accounts | No free managed PostgreSQL (self-managed app) | Fast auto-stop/start (~1–5 s) | Mandatory credit card barrier and higher operational overhead for managing PostgreSQL. |
| **Vercel / Cloudflare Workers + Neon** | Generous serverless invocations | External (Neon) | Per-function cold starts | Serverless/edge runtimes clash with a stateful-boot NestJS monolith and native C++ addons (`argon2`), adding adapter complexity. |

## Consequences

- **Easier:**
  - Zero-cost, credit-card-free public HTTPS deployment reachable by Android and iOS builds from any network (C-28, NFR-06f).
  - Clean separation between compute (Render) and database (Neon) validates low-level portability (C-31, NFR-02).
  - Automated migrations and idempotent seeding ensure every merge to `main` brings schema, game catalog, levels and `ADMIN` bootstrap up to date reliably.
- **Harder / trade-offs:**
  - Render's 15-minute spin-down introduces a 30–50 second delay on the first request after idle periods unless warmed up or kept alive.
  - Neon's 191.9 monthly compute hours require discipline: continuous keep-alive monitors must target `GET /health` (no SQL), never `GET /health/ready` or API data endpoints.
  - Render's free tier runs migrations/seed via the start command (or a CI release step) since Render's dedicated `preDeployCommand` feature is reserved for paid plans; the startup script (`prisma migrate deploy && npm run seed && node dist/main.js`) must therefore remain fast and strictly idempotent.
- **What we must keep true:**
  - Never commit `.env` files, connection strings, JWT secrets or `ADMIN` credentials (NFR-06e).
  - Keep `GET /health` free of database calls so keep-alive pings do not consume Neon compute hours.
  - Document the deployed production base URL and Swagger UI link (`/api/docs`) in `README.md` once Task 0001 deploys the service.
  - Warm up `GET /health` and verify `GET /health/ready` prior to delivery submission and the defense.

## References

- [Requirements Catalog](../requirements.md) — C-28, C-29, C-31, NFR-02, NFR-06
- [ADR-0002: NestJS (TypeScript) and PostgreSQL for the backend](0002-nestjs-and-postgresql.md)
- [ADR-0006: Only an ADMIN creates or changes levels](0006-admin-only-level-changes.md)
- Render Free Web Services documentation: https://render.com/docs/free
- Neon Free Tier & Prisma connection guide: https://neon.tech/docs/guides/prisma
- Prisma `migrate deploy` documentation: https://www.prisma.io/docs/orm/prisma-migrate/workflows/development-and-production
