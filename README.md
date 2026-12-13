# Meldora

A collaborative workspace for software teams to manage tasks and documents, record decisions, chat, and connect GitHub activity.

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

## Commands

```powershell
npm run dev        # development server
npm run build      # production build
npm start          # production server
npm run lint       # ESLint
npm run test:unit  # unit tests
npm run test:e2e   # Playwright tests
```

Unit tests in `config/` are included in version control. The `tests/` and `docs/` directories are currently ignored by Git, so review that policy before relying on local verification scripts or plans in a production handoff.

## Current limitations

- Chat uses a single-server realtime transport; multi-instance delivery and production recovery are not yet complete.
- Uploaded files are limited to 10 MiB, stored in PostgreSQL and served as downloads. Production storage and malware scanning need further work.
- The GitHub integration, notification delivery and access-revocation paths require further production verification.
- The custom server is intended for a long-running Node.js deployment. Set `REALTIME_ALLOWED_ORIGINS` to the public app origin in production.
