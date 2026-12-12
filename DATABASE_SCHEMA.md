# Data model

The source of truth is migrations/001_core.sql. The migration runner serializes updates under a PostgreSQL transaction lock and records applied filenames. Add new numbered files for changes.

A session maps a hashed random credential to one owner until expiry. Each owner has one personal workspace. Projects are unique by workspace and origin. Project UUIDs are public. Events are unique by project and event UUID. Both client and receipt timestamps are stored as timestamptz. Deleting a project cascades to its events.

Migration 002 adds scrypt-based local accounts, workspace memberships, a security-invoker access view, event dimensions, settings and check history. Migration 003 adds bounded interaction geometry and a partial replay index. Apply migrations in filename order.
