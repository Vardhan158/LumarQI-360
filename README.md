# Construction MERN starter

Domain-driven modular monolith with TypeScript. This is a scaffold, not a production application. All 13 business modules are intentionally unimplemented.

## Local setup
1. Install Node 22+, npm and Docker. Run `npm install` from repository root.
2. Run `docker compose up -d`. Initialize the local replica set once: `docker compose exec mongo mongosh --eval 'rs.initiate({_id:"rs0",members:[{_id:0,host:"localhost:27017"}]})'`. Wait for primary election. This unauthenticated Mongo instance is local development only.
3. Copy `backend/apps` to `backend/apps`. Replace OIDC placeholders with your actual identity provider configuration before using protected endpoints.
4. Run `npm run dev:api` and `npm run dev:web` in separate terminals. Open http://localhost:5173. API health: http://localhost:4000/health/live.
5. Run `npm run build` and `npm test`.

## Architecture
Each module owns its domain, use cases, persistence and HTTP interface. Cross-module calls must use explicit public application contracts; never import another module's Mongoose model. Keep domain code framework-free. Frontend features mirror business modules.

## Mandatory implementation gates
- Implement server-side project membership and contextual permissions before exposing business routes. Authentication alone is not authorization.
- Use replica-set transactions for coupled writes; unique compound indexes for idempotency; Decimal128 or integer minor units for money, never floating point.
- Implement versioned migrations and index provisioning before enabling writes.
- Implement transactional outbox, idempotent consumers, retry and dead-letter policies before asynchronous workflows.
- Implement immutable approved document versions, independent approvals, audit records and payment reconciliation.
- Production requires managed authenticated MongoDB, private networking, backups, distributed rate limiting, secrets management, upload quarantine, monitoring and verified recovery.
- Configure frontend OIDC login and API contracts after identity provider selection. No fake login or demo business data is included.
- Generate and commit package-lock.json after dependency resolution, change CI to npm ci, pin reviewed dependencies and add security scanning.

## Verification status
Source scaffold generated; dependency installation, compilation and runtime tests have not been verified. No production readiness or compliance claim.

## V2 upgrade
Read [verification and limitations](backend/docs/verification.md) before development. Run `npm install` and commit the generated lockfile, then `npm run verify`. After configuring MongoDB and initializing the replica set, run `npm run migrate -w @construction/api` before using scoped authorization. No membership is granted automatically.
# LumarQI-360
