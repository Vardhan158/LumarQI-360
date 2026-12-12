# Architecture decision record
MERN replaces the earlier Java/PostgreSQL proposal. Retain modular monolith to simplify deployment and enforce domain boundaries. MongoDB is appropriate for flexible project documents, but cross-document financial invariants need explicit transactions and indexes. Avoid unbounded embedded arrays. Use references for independently changing records.

Security risks: shared process blast radius, cross-project data leakage, NoSQL injection, mass assignment, token misuse, duplicate callbacks, document malware and privilege escalation. Mitigate through scoped repository queries, explicit DTO allowlists, verified OIDC tokens, independent approvals, transactional idempotency and restricted storage. Current scaffold only implements baseline HTTP protections and token verification; remaining controls are implementation gates.

Use a separate worker process for asynchronous jobs when outbox is implemented. Redis/BullMQ, object storage, OpenTelemetry and OpenAPI are planned integrations, not installed features. Extract services only when measured scaling or isolation requirements justify it.
