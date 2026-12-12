# Architecture

Next.js App Router serves a server-rendered dashboard. Server actions manage authentication and project creation. The browser polls through router refresh every five seconds while visible. The independent TypeScript SDK posts events directly to a route handler. The server validates them and inserts into PostgreSQL. The dashboard queries the last day and evaluates pure rules in lib/rules.ts. No external AI service is involved.

The current query scans each project's recent events. Introduce incremental aggregates and a durable worker before large workloads. Replace polling with authorized subscriptions and reconciliation once session tracking is available. Keep collection independent of monitoring jobs.
