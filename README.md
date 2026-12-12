# Meldora

A collaborative workspace for software teams to manage tasks and documents, record decisions, chat, and connect GitHub activity.

## Local setup

Requirements: Node.js 20.9 or newer, PostgreSQL, and a Clerk application.

1. Install dependencies and create a local environment file:

   ```powershell
   npm ci
   Copy-Item .env.example .env
   ```

2. Set `DATABASE_URL` and `DIRECT_URL` in `.env`. Add your Clerk `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY`; enable the sign-in methods you want to use in Clerk. Keep this file private.

3. Generate the Prisma client, apply migrations, and start the app:

   ```powershell
   npx prisma generate
   npm run db:deploy
   npm run dev
   ```

Open [localhost:3000](http://localhost:3000). The development server runs Next.js and Socket.IO on the same port.

For production, set `SITE_URL` to the canonical public origin, `https://meldora.site`. Requests to other hosts receive a `noindex` header; configure HTTPS and any `www` redirect at the hosting layer. The sitemap lists only published public pages.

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

Keep unit tests in `tests/unit`, Playwright tests in `tests/e2e`, and local verification scripts in `tests/integration`.

## Current limitations

- Chat uses a single-server realtime transport; multi-instance delivery and production recovery are not yet complete.
- Uploaded files are limited to 10 MiB, stored in PostgreSQL and served as downloads. Production storage and malware scanning need further work.
- The GitHub integration, notification delivery and access-revocation paths require further production verification.
- The custom server is intended for a long-running Node.js deployment. Set `REALTIME_ALLOWED_ORIGINS` to the public app origin in production.
