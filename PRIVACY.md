# Tracking and consent

The site operator must gate script loading on appropriate analytics permission. Respect refusal, avoid sensitive pages, and never place personal data in paths or campaign parameters. GPC and DNT 1 block collection. On revocation call window["omni_"+projectId]?.stop() on each page and prevent subsequent script loads. Reload tabs when consent changes.

Anonymous project-specific browser and visit UUIDs and timestamps live in local storage with memory fallback. Activity resets the session after a 30-minute gap. The SDK excludes common sensitive route names, masks many identifiers and omits queries except a restricted utm_source. Alphabetic path segments, campaign names and referrer domains can still be sensitive. A trusted proxy IP may be processed transiently for country and city. Check infrastructure logging separately.

Behavior recording is disabled by default. Require explicit recording consent before adding data-behavior="consented". Mark private containers data-private. The SDK samples scroll depth at most twice a second and captures normalized click positions plus up to 30 viewport rectangles at each interaction during the first ten minutes of a visit. No DOM text, screenshots, input values or key contents are recorded. Shapes and coordinates may still reveal activity. Exclude sensitive sites and pages. The report reconstructs up to 1,500 recent interactions with idle gaps capped at two seconds.

Run the worker for deletion of interaction events older than 24 hours and other telemetry older than 30 days. Turning off recording hides playback and blocks new interaction submissions. Archived project deletion cascades to events and checks.
