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

## Upgrade an existing installation to 0.2

Stop the old Node server. Keep the existing .env and database. Run npm ci, docker compose up -d --wait, npm run migrate, npm run build and npm start. Start one additional process with npm run worker for monitoring and retention. Reload any cached copies of tracker.js. The worker deletes interactions after 24 hours and other events and check history after 30 days. Back up any older data you need before starting it.

## Accounts and projects

- Sign in with email blank for the local owner. For individual local accounts set LOCAL_SIGNUP=true before starting the app. Use a unique email and at least 12 characters. Turn registration off again after enrollment. Existing users can still log in. Local email addresses are unverified identifiers.
- Open Account & team. Share your account ID with the workspace owner privately. The owner assigns access by ID. Select the shared workspace above the report. Admins can manage projects including deletion. Analysts can see behavior reports. Viewers see analytics without playback. Only owners grant or revoke access.
- For managed authentication use Supabase instead. Configure Google and GitHub providers in Supabase and allow APP_ORIGIN/auth/callback and APP_ORIGIN/auth/callback?reset=1 with APP_ORIGIN replaced by your exact server URL. Use the same browser for recovery. The local owner changes the environment password outside the app.
- Open a project's settings to rename, archive, restore or configure a funnel such as /, /pricing, /thanks. Use recorded paths, including :id masks. Archived projects reject events. Permanent deletion requires the exact archived name.
- For optional geography supply GEO_DB with a local licensed GeoLite2 City .mmdb path and set TRUST_PROXY=true only behind an exclusive trusted proxy that strips and replaces X-Real-IP. Otherwise location stays unknown.
- Enable monitoring in project settings. Publish the displayed TXT record. Run npm run worker continuously. A verified public HTTPS origin on port 443 with IPv4 is required. Allow up to a minute after DNS propagation. Probes run approximately every five minutes. Redirects are reported without following. Only a 200 HTML homepage up to 512,000 bytes receives SEO analysis.
- Heatmaps and interaction replay require both the project switch and data-behavior="consented" on the installed script after explicit permission. See PRIVACY.md. Load the script on secure origins only.
