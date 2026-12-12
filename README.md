# OmniTrack

An early self-hosted analytics workspace. Connect websites, see pageviews and load times, and investigate JavaScript errors. This build targets local evaluation.

## Start locally

Use Node 24, npm and Docker Compose v2. Run these commands from the repository root.

```sh
npm ci
npm run setup
docker compose up -d --wait
npm run migrate
npm run build
npm start
```

Setup creates a private .env once. Open http://localhost:3000 and enter LOCAL_PASSWORD from that file. Keep .env out of version control. Use npm run dev for development. Restart development after SDK changes to rebuild the script. Compose starts PostgreSQL only and preserves data in a named volume.

1. Add the exact origin of a website you control, including any nonstandard port.
2. Copy the script into the website's consent-approved flow. Use localhost for local tests. A remote HTTPS site needs an accessible HTTPS tracker host and matching APP_ORIGIN without a trailing slash.
3. Visit the website. Allow the script and collection origin in your site's CSP. Open the project to see measurements and suggestions. Check the network panel for HTTP 204 responses if the dashboard stays empty.

For optional Supabase Auth, remove LOCAL_PASSWORD and configure SUPABASE_URL and SUPABASE_KEY with a publishable key. Configure the email confirmation redirect in Supabase. This switches identity providers and creates separate personal workspaces. PostgreSQL remains separate. This mode requires live integration testing.

See [progress](PROGRESS.md), [architecture](ARCHITECTURE.md), [security](SECURITY.md), [privacy](PRIVACY.md) and [testing](TESTING.md).
