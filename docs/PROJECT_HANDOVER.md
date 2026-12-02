# ShelfSense project handover

## Status at handover

- Backend Phases 1-5 and Phase 6 are merged into `main`.
- Phase 6 implementation commit: `b570e7535d1cdedf68c5dcffb86b5530fe9464a8`.
- Phase 6 integration: [PR #5](https://github.com/yadav69tarun-byte/ShelfSense/pull/5),
  merged on 2026-12-02.
- `main` at verification: `a572bae79e10284763c13283dbb2d7f37d4cdae9`.
- Handover documentation branch: `docs/project-handover`, commit
  `a6806505a3c822bb0ab6a2d7658efdb68e5747e8` (pushed; not yet merged).
- Flyway migrations V1-V6 are present and tested with PostgreSQL 16.
- Phase 6 validation: backend 20 tests passed; frontend TypeScript/Vite build
  passed; Docker Compose end-to-end seller/buyer smoke flow passed in the
  existing local environment.
- Fresh-clone verification completed from the pushed handover branch in
  `C:\Users\yadav\Documents\ShelfSense-handover-verify` using isolated Compose
  project `shelvesense-handover`. PostgreSQL started healthy, Flyway applied
  V1-V6, Hibernate initialized, and the documented UI flow registered seller
  and buyer businesses, created stock and a listing, placed and accepted an
  order, deducted inventory from 20 to 16 only on acceptance, and updated the
  dashboard to 16 units and INR 32.00 in sales.
- No production deployment or external security review was completed as part
  of this handover.

The fresh-clone smoke-test database and uploads are retained in the isolated
`shelvesense-handover_*` named volumes. The pre-existing local volumes were
preserved.

The Phase 6 PR had no GitHub check runs or commit statuses reported when checked.
The branch was merged by the repository owner. A successful local test run is
not a substitute for CI or a production readiness review.

## Architecture

### Backend

The Spring Boot application is under `backend/` and is organized by domain:

- `auth`, `user`, and `business`: registration, login, refresh/logout, JWTs,
  user identity, and business profile/capabilities.
- `product` and `inventory`: product catalog, business-owned stock batches,
  quantity/status updates, and expiry.
- `listing`: surplus publication, discovery, seller management, filtering,
  pagination, and listing lifecycle.
- `order`: buyer/seller order views, order items, history, transitions, and
  acceptance-time stock transactions.
- `dashboard`: business-scoped aggregate metrics and recent orders.
- `upload`: image validation and a replaceable `ImageStorage` interface with a
  local filesystem implementation.
- `common`: API envelopes, pagination, and error handling.

Controllers expose `/api/...` endpoints (products and inventory retain the
`/products` and `/inventory` prefixes). JPA handles domain persistence; the
dashboard uses JDBC aggregate queries. `spring.jpa.hibernate.ddl-auto=validate`
keeps Hibernate from modifying the database schema.

### Frontend

`frontend/` contains the React 18 and TypeScript SPA. Vite serves it during local
Compose use and proxies API, product, inventory, and upload requests to the
backend. `src/api.ts` attaches the access JWT, handles API response envelopes,
and signals the UI when a request is unauthorized. `src/App.tsx` provides
registration/login and dashboard, business, product/stock, marketplace, and
order views.

The Compose frontend runs the Vite development server; the image build runs
`tsc -b` and `vite build` as a compile check. It is not a hardened production
static hosting setup.

### Database and migrations

Flyway scripts are in `backend/src/main/resources/db/migration/`:

| Version | Scope |
| --- | --- |
| V1 | Foundation schema |
| V2 | Authentication and business |
| V3 | Products and inventory |
| V4 | Surplus marketplace |
| V5 | Orders, items, history, constraints, and indexes |
| V6 | Surplus listing image URL |

Use forward-only migrations for schema changes. Do not edit an applied
migration; add a new version and test both Flyway migration and Hibernate
validation against PostgreSQL 16.

## Authentication and authorization

- Registration creates a user and business. Login returns a short-lived JWT
  access token and an HTTP-only refresh-token cookie.
- Protected API requests use `Authorization: Bearer <access-token>`.
- The backend refresh endpoint rotates refresh tokens. The current frontend does
  not automatically refresh an expired access token; it clears the stored token
  and asks the user to sign in again.
- The frontend stores the access JWT in `localStorage`. Review this tradeoff
  before production; consider an HTTP-only cookie/BFF design and CSRF controls.
- The authenticated user's business is the scope for private inventory,
  dashboard data, buyer/seller order access, and seller listing management.
- Buying and selling are controlled by business capability flags. Seller and
  buyer permissions are enforced in backend services; hiding/disabling controls
  in the UI is only a usability aid.
- Public marketplace discovery and public business profile reads are distinct
  from private `/api/businesses/me`.

The example secret and credentials are for local development only. No secret
management, HTTPS termination, production CORS policy, or deployment identity
provider is configured here.

## Inventory, listings, and orders

### Inventory

Inventory batches belong to a business and product and include quantity, unit
price, batch number, optional expiry date, and an availability status. Inventory
status can be `ACTIVE`, `LOW_STOCK`, or `OUT_OF_STOCK`; low-stock behavior uses
the threshold defined by the existing inventory implementation.

### Surplus listings

Listings are seller-owned and reference an inventory batch. Multiple active
listings may reference one batch; their aggregate active quantity is constrained
against available stock. Publishing or placing a pending order does not deduct
or reserve inventory. Listing discovery filters and paginates active,
available, non-expired offers. Sellers can view and manage their own listings,
including paused listings.

Listing status values are `ACTIVE`, `PAUSED`, `SOLD_OUT`, `EXPIRED`, and
`CANCELLED`. Inventory/listing expiry and stock changes can make an offer
unavailable; server-side checks remain authoritative.

### Orders and stock transaction

An order is between exactly one buyer business and one seller business, and its
items contain price/product snapshots. Mixed-seller requests are rejected.
Creating a pending order does not reserve stock.

Allowed lifecycle:

```text
PENDING -> ACCEPTED -> COMPLETED
PENDING -> REJECTED
PENDING -> CANCELLED
```

Only the seller can accept/reject and only the buyer can cancel its pending
order. Acceptance rechecks inventory and uses database transactions/locking to
deduct stock atomically; insufficient stock must not result in partial
deduction. Listing quantities/statuses are reconciled after acceptance.
Rejected or cancelled orders do not deduct stock.

### Dashboard

Dashboard APIs scope summary, inventory/listing counts, order counts, sales and
purchases, and paginated recent orders to the authenticated business. Sales and
purchases use accepted/completed order totals, as implemented by Phase 6.

## Image storage

`POST /api/uploads/images` requires authentication. The backend accepts valid
JPEG/PNG content, checks decoded image content against MIME type and extension,
enforces configured request/file limits and a decoded-pixel ceiling, and stores
the image using a generated UUID filename. The caller-supplied filename is not
used as a destination path. The current `LocalImageStorage` persists files in
the `shelvesense_uploads` Docker volume and returns a public URL under
`/uploads/`.

Storage is replaceable through `ImageStorage`, but cloud storage, deletion,
orphan cleanup, image transformation, malware scanning, and access-controlled
media are not implemented. Uploaded images are public to anyone with their URL.

## Environment and local data safety

Copy `.env.example` to `.env`. Variables currently defined there:

| Variable | Purpose | Local default |
| --- | --- | --- |
| `POSTGRES_DB` | Compose database name | `shelvesense_db` |
| `POSTGRES_USER` | Compose database user | `shelvesense` |
| `POSTGRES_PASSWORD` | Local database password | development placeholder |
| `POSTGRES_HOST_PORT` | Host port mapped to PostgreSQL | `5433` |
| `JWT_SECRET` | HMAC key for access JWTs (minimum 32 chars) | development placeholder |
| `UPLOADS_MAX_FILE_SIZE` | Maximum accepted image size | `5MB` |
| `UPLOADS_MAX_REQUEST_SIZE` | Multipart request maximum | `6MB` |

Compose also supplies the internal JDBC URL, allowed frontend origin, upload
directory, and public upload base URL. `.env` is ignored by Git. Never commit a
real `.env`, credentials, JWT signing key, database dump, or uploaded customer
data. `docker compose down` preserves named volumes; `docker compose down -v`
deletes them and must not be used without explicit backup and approval.

## Verification commands

From the repository root in PowerShell:

```powershell
.\backend\mvnw.cmd -f backend\pom.xml clean test
docker compose build frontend
docker compose up --build -d
docker compose ps
docker compose logs --tail 100 backend
```

The backend tests use PostgreSQL 16 Testcontainers and require Docker. The
dashboard/upload integration tests also verify business isolation, upload
validation, public image serving, V6, and Hibernate schema validation.

For route definitions and payloads, see [`API_CONTRACT.md`](API_CONTRACT.md).

## Limitations and owner checklist

- MVP only: no deployment pipeline, CI checks, observability, backups, alerting,
  operational runbooks, or production hosting configuration.
- No automatic access-token refresh in the UI; localStorage is used for access
  tokens.
- Local image storage is single-instance and public; no cloud backend or media
  lifecycle management exists.
- Product and order workflows have only the current tested MVP behavior; no
  payment, shipment, tax, invoice, or external catalog integrations.
- At handover verification, the remote historical `feature/backend-auth` tip
  contained the same `/api/businesses/me` authentication rule and regression
  assertion already present on `main`, but its commit was not an ancestor of
  `main`. Its tree diff should be reviewed before anyone decides to delete that
  retained branch. Do not infer completion solely from a branch name.
- Other historical feature branches remain on origin. They are not active
  delivery work by virtue of existing; check PRs and compare actual tree/commit
  contents before cleanup.

Recommended owner actions:

1. Review the [future roadmap](NEXT_STEPS.md) and assign an owner to security,
   automated CI, backup/restore, and deployment.
2. Verify repository branch protection and required status checks.
3. Rotate all local/deployment secrets before sharing any environment.
4. Back up the database and image volume before migrations, cleanup, or release
   operations.
5. Decide whether to retain historical branches and local demonstration data.
