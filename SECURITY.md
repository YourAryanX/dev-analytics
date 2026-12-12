# Security boundary

Keep this version local. Use generated random credentials. Sessions use HttpOnly, SameSite Lax cookies with Secure enabled for HTTPS origins and up to one hour of validity. Sign-out removes the local session. Next server actions perform same-origin checks. Project access runs under a restricted role with a transaction-local owner ID and row-level policies. Authentication and collection currently use a privileged server connection. Never share this connection with clients.

Before public deployment, separate migration and runtime roles, verify domain ownership, add shared rate limiting, harden reverse proxy headers and request limits, implement revocation and audit logs and test Supabase email flows. Origin checks reduce accidental submissions but anyone can forge public telemetry. In-memory login limits are shared by the process and can block legitimate users.

Local signup is disabled unless explicitly enabled and does not prove email ownership. Use verified account IDs for sharing. The worker requires TXT verification, public IPv4, pinned resolution, TLS hostname validation, bounded response size and no redirect following. Isolate worker egress and protect DNS. Never enable TRUST_PROXY for directly reachable collectors.
