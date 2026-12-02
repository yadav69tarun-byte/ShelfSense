# Recommended next steps

This is a prioritized handover roadmap, not a promise that these items are
already implemented. Confirm ownership and acceptance criteria before starting
each item.

## 1. Establish safe ownership and delivery

- Assign maintainers for GitHub, deployment, PostgreSQL, and image storage.
- Enable branch protection for `main`, require pull-request review, and add
  required CI checks.
- Add CI for Java 25/PostgreSQL 16 Testcontainers tests and frontend
  TypeScript/Vite builds.
- Add dependency and secret scanning; rotate any credentials that may have been
  used outside local development.
- Define a versioning, release, migration, and rollback policy before tagging
  future production releases.

## 2. Production security review

- Review JWT and refresh-token storage. The UI currently stores the access JWT
  in `localStorage` and requires re-login on expiry even though the backend
  supports refresh-token rotation. Consider an HTTP-only cookie/BFF model and
  explicitly designed CSRF protections.
- Replace all example credentials with managed secrets; enforce HTTPS, secure
  cookie settings, restrictive CORS, and production profiles.
- Review upload authorization, public image exposure, abuse/rate limits,
  decompression/pixel limits, image metadata, malware scanning, orphan cleanup,
  and storage quotas.
- Run a security review and document incident response and data-retention
  policies.

## 3. Operability and data resilience

- Select hosting for the API, frontend, PostgreSQL, and object storage.
- Add automated encrypted database backups, image backups, retention, and
  regularly tested restore procedures.
- Add health/readiness endpoints, structured request/error logs, metrics,
  tracing, uptime monitoring, and alerts.
- Plan how Flyway migrations are applied and rolled back safely in deployed
  environments; migrations should remain forward-only.

## 4. Product and marketplace improvements

- Add UX and API support for product editing, richer inventory selection,
  category management, and explicit stock adjustments/audit trails.
- Add marketplace detail pages, search UX for all contract filters/sorting,
  meaningful empty/error states, and a reviewed public seller profile.
- Add order pagination controls, buyer/seller history filters, and explicit
  completion/cancellation confirmation.
- Review business rules for listing reservations, expiry policy, stock
  reconciliation, and concurrent order acceptance with domain owners. Current
  behavior deliberately does not reserve stock for pending orders.

## 5. Scale and maintainability

- Measure dashboard/search queries with realistic data and add indexes only
  from query plans and workload evidence.
- Move image storage behind an object-store implementation while preserving the
  existing `ImageStorage` boundary; plan URL migration and cache policy.
- Add API compatibility/versioning guidance, contract tests, and generated
  client support if more clients are introduced.
- Add accessibility, responsive-device, and cross-browser checks to frontend
  review.

## Definition of done for any follow-up

Each change should include an owner, issue/acceptance criteria, authorization
and data-isolation review, tests against PostgreSQL where transactional or SQL
behavior changes, updated API/setup docs, a reviewed PR, and passing required
CI checks. Do not mark retained branches or roadmap items complete based only
on their names.
