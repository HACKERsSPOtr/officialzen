# OFFICIAL ZEN Dashboard

The dashboard is an Express application adapted to run as a Cloudflare Worker.
The Discord bot remains a separate, always-on service.

## Deploy with Cloudflare Workers

1. Import this repository in **Cloudflare Workers & Pages** as a Worker
   connected to the repository. Use `npm run build:cloudflare` as the build
   command and `npx wrangler deploy` as the deploy command.
2. Before the first public request, configure these Worker variables:
   - `DASHBOARD_URL`: the full URL, including `https://`, assigned to the Worker
     (for example, `https://officialzen.workers.dev`).
   - `CLIENT_ID`: the Discord application's client ID.
   - `BOT_API_URL`: the public HTTPS origin of the separately hosted bot API.
3. Add these values as **Worker secrets**, not repository files:
   - `DISCORD_CLIENT_SECRET`
   - `SESSION_SECRET` (use a random value of at least 32 bytes)
   - `BOT_API_KEY` (use the same strong key configured for the bot API)
4. Add `<DASHBOARD_URL>/auth/callback` to the Discord application's OAuth2
   redirect URLs.
5. Configure the bot host's API endpoint behind HTTPS and ensure its dashboard
   API accepts the same `BOT_API_KEY`. Do not expose the bot token or SQLite
   database through the website or repository.

The Wrangler config sets `keep_vars: true` so deployments from GitHub do not
remove variables configured in the Cloudflare dashboard. Verify the dashboard
values and secrets are present before the first deploy; they are not stored in
this repository.

Cloudflare Workers uses `cloudflare/worker.mjs`; the build script precompiles
the EJS views for the Worker runtime. Static files are served from `public/`.
The generated view bundle is intentionally ignored by Git and regenerated
during builds.

## Local development

Run `npm install`, configure the local environment, then use `npm start`.
For Cloudflare's local runtime, copy `.dev.vars.example` to `.dev.vars`, fill
in local values, then run `npm run dev:cloudflare`.

For production, add `DISCORD_CLIENT_SECRET`, `SESSION_SECRET`, and `BOT_API_KEY`
with `npx wrangler secret put <NAME>`. Set `CLIENT_ID`, `DASHBOARD_URL`, and
`BOT_API_URL` as Worker variables in Cloudflare. Do not commit `.dev.vars`.

The Worker cannot reach a bot API at `127.0.0.1`; production requires
`BOT_API_URL` to be a reachable HTTPS URL. Keep the bot API protected by its
API key and do not expose its port broadly.

## Checks

Run `npm test` to validate the bot API configuration, encrypted session cookie,
and compiled EJS views. `npm run deploy:cloudflare -- --dry-run` builds the
Worker bundle without publishing it.
