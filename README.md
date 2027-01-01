# Meldora

A collaborative workspace for software teams to manage tasks and documents, record architecture decisions, chat in real time, and link GitHub pull requests, issues, and deployments directly to work items.

**Live Demo:** [meldora.site](https://meldora.site) &nbsp;|&nbsp; **Decision Templates:** [meldora.site/templates/decision-log](https://meldora.site/templates/decision-log)

## Key Features & Engineering Highlights

- **Team Workspaces & RBAC:** Modeled workspaces, projects, memberships, and role-based permissions (`admin`, `member`, `viewer`) in PostgreSQL with Prisma ORM and Clerk authentication.
- **Real-Time Chat:** Custom Socket.IO server (`server.cjs` / `realtime/`) with optimistic UI updates and incremental message history pagination.
- **Rich Documents & Decisions:** Collaborative rich-text editing powered by Tiptap, linked directly to tasks and team decisions.
- **GitHub App Integration:** Connects pull requests, issues, and deployments directly to tasks and engineering decisions with webhook handling.
- **Security & Production Readiness:** Optional ClamAV attachment scanning (`HTTP 422`/`503` enforcement), environment validation (`npm run release:check`), and read-only Prisma migration ledger checks (`npm run release:database`).
- **Testing & CI/CD:** Unit tests (Vitest), end-to-end tests (Playwright), local PostgreSQL via Docker Compose, and GitHub Actions CI (`.github/workflows/ci.yml`).

## Tech Stack

| Layer | Technologies |
|---|---|
| **Framework & Language** | Next.js (App Router), React, TypeScript |
| **Database & ORM** | PostgreSQL, Prisma ORM |
| **Auth & Validation** | Clerk, Zod, React Hook Form |
| **Realtime & Integrations** | Socket.IO, GitHub App (webhooks) |
| **UI & Editor** | Tailwind CSS, Radix UI / shadcn, Tiptap |
| **Testing & Tooling** | Vitest, Playwright, ESLint, Docker Compose, GitHub Actions |

## Local setup

Requirements: Node.js 20.9 or newer, PostgreSQL, and a Clerk application.

1. Install dependencies and create a local environment file:

   ```powershell
   npm ci
   Copy-Item .env.example .env
   ```

2. Set `APP_ENV="development"` in `.env`. Set `DEV_DATABASE_URL` and `DEV_DIRECT_URL` to your local PostgreSQL database; the example values match `docker-compose.yml`. Add `DEV_NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `DEV_CLERK_SECRET_KEY` for your development Clerk application. Keep this file private.

3. Generate the Prisma client, apply migrations, and start the app:

   ```powershell
   npm run db:generate
   npm run db:deploy
   npm run dev
   ```

Open [localhost:3000](http://localhost:3000). The development server runs Next.js and Socket.IO on the same port.

Use `APP_ENV="production"` to select production settings. Prefix any setting that differs between environments with `DEV_` or `PROD_` in the same `.env` file, for example `DEV_CLERK_SECRET_KEY` and `PROD_CLERK_SECRET_KEY`. The selected values become the normal variable names used by the app. Unprefixed settings are shared, and canonical variables supplied directly by the hosting environment take precedence. When `APP_ENV` is absent, the app uses `NODE_ENV` to select the mode.

For production, configure Neon and the production Clerk and GitHub values in the hosting environment or as `PROD_` variables. Set `SITE_URL` to the canonical public origin, `https://meldora.site`. Requests to other hosts receive a `noindex` header; configure HTTPS and any `www` redirect at the hosting layer. The sitemap lists only published public pages.

Use the `npm run db:*` commands for Prisma operations so they use the selected environment; running `npx prisma` directly does not apply the switch. `APP_ENV` changes configuration selection, not Next.js's build mode: rebuild after changing public variables before running `npm start`.

Before deploying the project hierarchy and default-chat migrations, back up the production database and verify `DATABASE_URL` and `DIRECT_URL` point to the intended Neon database. Configure the Railway service pre-deploy command as `npm run db:deploy`, and coordinate a pause in writes during the migration: the currently running version can otherwise create records while existing work is being assigned to projects. Verify migrations and the newly deployed app before resuming normal traffic. Preserve the existing `GITHUB_TOKEN_ENCRYPTION_KEY` across deployments.

To run Lighthouse against indexable public pages locally, first run `npm run build`, then `npm run seo:local` and audit `http://localhost:3001` in a signed-out browser. This server listens only on the local machine; private routes still return `noindex`. Canonical URLs continue to point to the configured production domain. Stop the server with Ctrl+C when finished.

## GitHub integration

Create and install a GitHub App with read access for pull requests, issues and deployments. Set its slug, client ID, client secret and callback URL in `.env`; the callback must match `GITHUB_APP_CALLBACK_URL` and the origin used to access the app. Generate a stable 32-byte base64 value for `GITHUB_TOKEN_ENCRYPTION_KEY` as shown in `.env.example`.

Workspace admins can connect accessible repositories. Each user must authorize GitHub to view repository details. For webhook recovery, configure the App ID, base64-encoded private key and webhook secret, and use a publicly reachable webhook URL at `/api/v1/integrations/github/webhook`.

## Decisions and onboarding

The public demo uses sample records. Opening `/dashboard/decisions?template=decision` starts an editable example. Saving creates a project-visible draft. A decision status change sends the announcement. The draft creator can delete a draft while they retain project editing access.

The browser keeps unsaved decision edits in session storage, scoped to the user, workspace, project and decision. Reopen the record in the same tab within 24 hours to recover them. If a teammate saved a newer revision, compare the earlier text before making changes. Closing the tab or blocking storage can prevent recovery.

## Sign-in and account creation

Clerk verifies the session and handles any required new-device email challenge. After verification the app checks the local account by Clerk ID before navigating to the requested work. Profile refresh for a returning user runs after the response. Account edits still wait for synchronization. A failed background refresh can leave profile details stale until a later sign-in. Invitation acceptance checks the verified Clerk email separately.

New users wait for the server to retrieve their identity and create their records in a transaction. Keep the new-password minimum in `lib/validation.ts` aligned with the Clerk signup and recovery policy. When measuring latency, record time to the code form separately from code submission to the dashboard. A test verification code does not measure inbox delivery time.

## Invitations and review reminders

Set the server secrets in your deployment environment. Keep `RESEND_API_KEY` private. Use a verified sender and the HTTPS origin serving this database.

```dotenv
RESEND_FROM="Meldora <notifications@meldora.site>"
EMAIL_BASE_URL=https://meldora.site
EMAIL_ENABLED=true
```

Apply migrations with `npm run db:deploy` before starting the long-running Node server with `npm start`. Leave email disabled for development and tests. Restart the server after changing the configuration.

The team page provides a shareable link even when automatic delivery is disabled, unconfirmed or limited. The database limits automatic invitation delivery to 50 attempts per workspace in a rolling hour across application instances. It counts attempts when delivery is disabled or fails, and it keeps the quota when invitations are deleted. On first use it includes retained invitations created in the previous hour. A queued message means Resend accepted the request. The review worker runs on startup and every ten minutes. Owners with project access receive one upcoming reminder within seven days and another when due, using UTC dates. Enabling the worker includes existing overdue decisions. The database records each stage per decision, owner and review date. Unconfirmed requests can retry after an hour.

## Usage events

Listen for `meldora:funnel` in the browser to inspect the demo and signup steps. The app supports an existing analytics integration or `NEXT_PUBLIC_ANALYTICS_ENDPOINT`. Without either, the signed-in app submits fixed categories to `/api/v1/usage`. Filter server logs for `"message":"Product usage"`. The fallback excludes anonymous visits, free text, identifiers and paths.

- `activation_milestone` with kind `decision` records a successful transition to decided.
- `linked_decision_opened` with reader `teammate` means someone other than the creator opened a decided record with a linked task, document or accessible pull request.
- `weekly_decision_use` counts the first such read by either reader type per browser, account and workspace in each UTC week starting Monday. A consecutive visit follows use in the previous week. Returning means there was a longer gap.

These are approximate browser-reported counts. Switching devices or clearing site data can reset first-access and repeat-use markers.

## Production checks

Run `npm run release:check` with the variables supplied by the host before deploying the full collaboration feature set. For a separate preparation file with canonical production values, run `node --env-file=.local-private/production.env config/release-check.cjs` from a clean shell. The command validates the supplied environment only, prints variable names for missing or invalid settings, and makes no external requests. It leaves the application startup path unchanged. Use `APP_ENV=production` for the production build and server.

Run `npm run release:database` with the same production environment, or `node --env-file=.local-private/production.env config/release-database.cjs` against the preparation file. This reads the Prisma migration history in a read-only transaction on the direct connection. Exit code 0 means history matches, 2 means pending migrations only, and 1 means the connection or history requires review. The default-chats migration contains mixed line endings. Keep its `.gitattributes` rule and exact bytes together when committing so the deployed file matches the database checksum. Retrieve the original migration if another checksum differs. Keep the migration ledger intact while investigating. A matching ledger alone cannot verify the live schema or the contents of a backup.

1. Capture a database backup before migrations. Restore into an isolated database with outbound delivery disabled. Compare workspace and project memberships, task assignments, review delivery records, chat messages, attachment bytes and foreign keys. Record restore time and the recovery point. Keep the original backup until the release checks pass.
2. Verify the target of both database URLs. Generate the Prisma client and build with the production public configuration. Apply migrations once during the release window and confirm status. Avoid running the new review worker until the production sender, origin and existing overdue records are verified.
3. Exercise a test workspace with an admin, member and viewer. Check invitations, assignments, discussion notifications, signed-in links, access removal and chat reconnection. Use a controlled repository to verify webhook delivery, missed events and removal of repository access. Verify email in an authorized inbox before inviting customers.
4. If verification fails, pause writes and worker delivery before rollback. Keep a record of writes after the backup and reconcile them before any restore. Test the previous application against the migrated schema first. Never overwrite production with a rehearsal database.

## Attachment scanning

The app keeps the 10 MiB attachment limit and PostgreSQL storage. Configure an up-to-date ClamAV daemon using `CLAMAV_SOCKET` for an absolute Unix socket path or `CLAMAV_PORT` for TCP. TCP defaults to loopback. For a separate private Railway service, set `CLAMAV_HOST` to its `<service>.railway.internal` hostname and set `CLAMAV_PORT` to the daemon's port. The app rejects public TCP hosts because ClamAV does not authenticate TCP clients. Set `UPLOAD_SCAN_REQUIRED=true` in production. Use a stream limit above the attachment limit, keep the daemon private, and verify signature updates and availability separately.

The app checks files before storage and again on download, including older uploads. A detection blocks transfer with HTTP 422. An unavailable scanner, invalid response or timeout returns HTTP 503 when configured. Without a configured endpoint, required scanning blocks file transfer. Development can omit the endpoint and leave required scanning off.

## Commands

```powershell
npm run dev        # development server
npm run build      # production build
npm start          # production server
npm run lint       # ESLint
npm run test:unit  # unit tests
npm run test:e2e   # Playwright tests
```

Test files, including local database checks in `config/`, and the `tests/` and `docs/` directories are ignored by Git. The test commands require the private test files.

## Current limitations

- Chat uses a single-server realtime transport; multi-instance delivery and production recovery are not yet complete.
- Verify the scanner with a real daemon and rehearse restore against the hosted database before handling sensitive files. PostgreSQL still stores file bytes.
- The GitHub integration, notification delivery and access-revocation paths require further production verification.
- The custom server is intended for a long-running Node.js deployment. Set `REALTIME_ALLOWED_ORIGINS` to the public app origin in production.
