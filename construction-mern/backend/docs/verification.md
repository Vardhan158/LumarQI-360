# V2 engineering baseline — verification status

Implemented: scoped membership authorization example, strict persistence schemas and index bootstrap, transaction wrapper, audit/outbox/idempotency storage primitives, lint/format configuration, static import boundary checker, authorization tests and CI gates.

Not implemented: business modules, membership provisioning, full RBAC matrix, outbox delivery worker, atomic idempotency execution, immutable external audit storage, distributed rate limiting, secrets provider, production containers, telemetry, frontend/E2E testing, versioned migrations, full OpenAPI contracts, ASVS verification. Storage primitives are not complete workflows. The import checker is limited to static imports/exports and is not a security boundary.

Dependency registry was unreachable in the authoring environment. No lockfile was fabricated; compilation, lint, runtime and integration tests are unverified. Run npm install locally, review and commit package-lock.json, then run npm run verify. CI intentionally uses npm ci and fails until the lockfile exists. Local MongoDB is unauthenticated and must never be exposed or used in production. Production requires authenticated TLS MongoDB, secret management, explicit proxy configuration and independent security review. Do not use real customer data until controls are validated.
