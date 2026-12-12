# Local deployment

Follow README.md for a single Node process and a persistent PostgreSQL 17 container. Use the same unexpanded database password in both environment entries for manual configuration. Keep database port 5439 on loopback. Back up the database and private environment file separately before migration. Do not run setup again against an existing volume. Public deployment and restore testing are pending the controls in SECURITY.md.
