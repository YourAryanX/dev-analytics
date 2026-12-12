# Verification

Run npm run check, npm run lint, npm test and npm run build. Start the built server as described in the README. In another terminal run npx playwright install chromium and npm run e2e. Set CHROMIUM_PATH to use an installed browser instead.

Run browser tests only on a disposable local instance with port 4212 available. The test uses a temporary synthetic project and removes it on exit. It signs in, creates a project, serves a test site with duplicate script tags, visits two paths, triggers an error, checks the database, tests an invalid origin, resends a duplicate event, checks another owner's visibility, verifies the recommendation and signs out.
