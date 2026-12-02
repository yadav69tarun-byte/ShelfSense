# ShelfSense project handover

For an ordered setup, demonstration, and first-contribution checklist, start
with [`TEAMMATE_FIRST_DAY.md`](TEAMMATE_FIRST_DAY.md).

## Status at handover

- Backend Phases 1-5 and Phase 6 are merged into `main`.
- Phase 6 implementation commit: `b570e7535d1cdedf68c5dcffb86b5530fe9464a8`.
- Phase 6 integration: [PR #5](https://github.com/yadav69tarun-byte/ShelfSense/pull/5),
  merged on 2026-12-02.
- `main` at verification: `a572bae79e10284763c13283dbb2d7f37d4cdae9`.
- Phase implementation PRs #1-#5 are merged into `main`. The detailed phase
  record is below; consult GitHub and `git log` for the latest branch state.
- The main commit recorded during the initial handover verification was
  `a572bae79e10284763c13283dbb2d7f37d4cdae9`; later documentation-only commits
  may advance `main` without changing the application behavior described here.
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

## Phase history

| Phase | Delivered | Integration record |
|---|---|---|
| 1 — Backend foundation | Spring Boot application, PostgreSQL/Flyway baseline, health route, shared API response/error handling, security and persistence foundation | Foundation commit `de7eda8` on `main` |
| 2 — Authentication and business | Registration/login, user/business model, business profile APIs, JWT security and authorization | [PR #1](https://github.com/yadav69tarun-byte/ShelfSense/pull/1), merged |
| 3 — Products and inventory | Product catalog, shared case-insensitive SKU resolution, business-owned stock batches, stock status and expiry data | [PR #2](https://github.com/yadav69tarun-byte/ShelfSense/pull/2), merged |
| 4 — Surplus marketplace | Listing lifecycle, search/filter/sort/pagination, ownership checks, inventory locking and active-quantity constraints | [PR #3](https://github.com/yadav69tarun-byte/ShelfSense/pull/3), merged |
| 5 — Orders and transactions | Buyer/seller workflows, status history, price snapshots, acceptance-time stock deduction and concurrency protection | [PR #4](https://github.com/yadav69tarun-byte/ShelfSense/pull/4), merged |
| 6 — Dashboard, uploads and frontend | Business-scoped dashboard queries, image storage/upload API, React/Vite MVP and Compose integration | [PR #5](https://github.com/yadav69tarun-byte/ShelfSense/pull/5), merged |

These are implementation summaries, not a promise that every future or
aspirational item in older planning documents exists. The branch name alone is
not evidence of integration; verify commits and PR state on GitHub.

## Architecture

### Backend

The backend uses Java 25, Spring Boot 4.2.0, Spring Data JPA, Spring Security,
Flyway, and PostgreSQL 16. The Spring Boot application is under `backend/` and
is organized by domain:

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

`frontend/` contains a React 18.3, TypeScript 5.8 SPA built with Vite 6. Vite
serves it during local Compose use and proxies API, product, inventory, and
upload requests to the backend. `src/api.ts` attaches the access JWT, handles
API response envelopes, and signals the UI when a request is unauthorized.
`src/App.tsx` provides registration/login and dashboard, business,
product/stock, marketplace, and order views.

The Compose frontend runs the Vite development server; the image build runs
`tsc -b` and `vite build` as a compile check. It is not a hardened production
static hosting setup.

The current UI does not use React Router or URL-based page routes. `App.tsx`
switches between Dashboard, Products & stock, Marketplace, Orders, and Business
views. The API contract's older route table is now corrected to describe these
screens. Backend authorization, not hidden or disabled UI controls, is the
security boundary.

### Repository map

```text
backend/
  src/main/java/com/shelvesense/backend/
    auth/       authentication endpoints, DTOs, service and refresh tokens
    business/   business entity, profile API, repository and service
    common/     API envelope, pagination and exception responses
    config/     Spring Security and CORS configuration
    dashboard/  dashboard API, aggregate repository and response DTOs
    inventory/  stock-batch API, entity, repository and service
    listing/    surplus listing API, entity, repository and service
    order/      order API, order items/history, repository and service
    product/    product catalog API, entity, repository and service
    security/   JWT properties/service/filter and REST security handlers
    upload/     image upload API, validation, storage interface and local store
    user/       user entity, role and repository
  src/main/resources/
    application.properties
    db/migration/       Flyway V1-V6
  src/test/java/        unit, repository and PostgreSQL integration tests
frontend/
  src/
    App.tsx             application screens and user interactions
    api.ts              fetch wrapper, bearer token, API envelope and upload
    main.tsx            React root and global CSS entry point
    styles.css          application styling and responsive layout
    types.ts            TypeScript DTO and page types
  vite.config.ts        development API proxy
  Dockerfile            TypeScript/Vite build and Vite dev-server command
docs/                    API contract, setup, handover and roadmap
docker-compose.yml       PostgreSQL, backend, frontend and named volumes
```

### Backend package responsibilities

| Package | Responsibility and extension point |
|---|---|
| `auth` | Registration/login/refresh/logout controllers, request/response DTOs, password verification, refresh-token hashing/rotation. Put authentication workflow here, not in UI code. |
| `user` | `User`, `UserRole`, and user persistence. A user belongs to one business; multiple users can reference the same business in the schema. |
| `business` | Business profile persistence and `/api/businesses` APIs. Capability flags `canBuy`/`canSell` belong to the business. |
| `product` | Shared product catalog and SKU rules. A product stores its creating business; only that business may update it. |
| `inventory` | Business-owned product batches, quantity/price/expiry/status and ownership-scoped reads/updates. |
| `listing` | Listing lifecycle, marketplace query filters, seller ownership, active listing aggregate checks and inventory locking. |
| `order` | Buyer/seller order workflow, totals and immutable item snapshots, transition history, row locking and transactional stock changes. |
| `dashboard` | Business-scoped summary DTOs and JDBC aggregate queries; recent orders are read through the order repository. |
| `upload` | MIME/extension/content validation and configurable storage through `ImageStorage`; `LocalImageStorage` is the current implementation. |
| `security` | JWT signing/verification, bearer filter, JWT properties, authentication entry point and access-denied handler. |
| `config` | Stateless Spring Security filter chain, CORS allow-list and password encoder. |
| `common` | `ApiResponse`, `PageResponse`, API errors/exceptions, and the global REST exception handler. Reuse these conventions in new controllers. |
| root package | `ShelvesenseBackendApplication` bootstraps Spring; `ApiController` exposes the root and health routes. |

Controllers translate HTTP input/output and should not contain business rules.
Put validation in request DTOs, authorization and domain rules in services, and
queries/locking in repositories. Do not return JPA entities directly.

### Frontend module responsibilities

| Module | Current role |
|---|---|
| `src/main.tsx` | Mounts `App` into `#root` and imports the global stylesheet. |
| `src/App.tsx` | Owns auth/session state, view switching, loading/errors/notices, refreshes the workspace data, and wires forms/actions to APIs. Contains the dashboard, products/stock, marketplace, orders, business, and auth screen components. |
| `src/api.ts` | Sends relative API requests, attaches the stored access JWT, parses `{success,message,data,errors,timestamp}`, clears auth on 401, and uploads multipart images. |
| `src/types.ts` | Defines products, inventory, listings, orders, dashboard, business, and pagination types. Keep it synchronized with Java response DTOs. |
| `src/styles.css` | Visual system, layout, component styles and responsive rules. |
| `vite.config.ts` | Proxies `/api`, `/products`, `/inventory`, and `/uploads`; the target is `VITE_API_PROXY_TARGET`, defaulting to `http://localhost:8080`. |
| `package.json` | `npm run dev`, `npm run build` (`tsc -b && vite build`) and `npm run preview`; no frontend test script is configured. |

### Database and migrations

Flyway scripts are in `backend/src/main/resources/db/migration/`:

| Version | Scope |
| --- | --- |
| V1 | Flyway baseline/schema history; no business tables are created by this script |
| V2 | Authentication and business |
| V3 | Products and inventory |
| V4 | Surplus marketplace |
| V5 | Orders, items, history, constraints, and indexes |
| V6 | Surplus listing image URL |

Use forward-only migrations for schema changes. Do not edit an applied
migration; add a new version and test both Flyway migration and Hibernate
validation against PostgreSQL 16.

### Database tables and relationships

| Table | Purpose and important relationships |
|---|---|
| `businesses` | Company identity, contact/location fields and `can_buy`/`can_sell` capabilities. Parent of users, inventory, listings, and buyer/seller orders. |
| `users` | Login identity, BCrypt password hash, role, active flag and required `business_id` foreign key. Email is unique. Multiple users may belong to one business. |
| `refresh_tokens` | Stores a SHA-256 hash of each refresh token, expiry and revocation timestamps; belongs to a user and is deleted with that user. The raw refresh token is sent only in an HTTP-only cookie. |
| `products` | Shared catalog data with a `created_by_business_id` owner. SKU is globally unique case-insensitively. |
| `inventory_items` | One business's product batch: quantity, unit price, batch number, optional expiry and derived status. Unique per business/product/batch, case-insensitively. |
| `surplus_listings` | Seller offer referencing an inventory batch. Composite `(inventory_item_id, seller_business_id)` foreign key ensures the seller owns that batch. Multiple listings may reference one batch. |
| `orders` | One buyer business, exactly one seller business, total, status and timestamps. |
| `order_items` | Listing and quantity plus product-name, unit-price and subtotal snapshots. Belongs to an order; duplicate listing lines within one order are prohibited. |
| `order_status_history` | Append-only transition record with prior/next status, actor business, optional note and timestamp. |

Relationship summary:

```text
Business 1 ── * User
Business 1 ── * InventoryItem * ── 1 Product
Business 1 ── * Product (creator/owner)
InventoryItem 1 ── * SurplusListing 1 ── * OrderItem * ── 1 Order
Business 1 ── * Order (buyer)
Business 1 ── * Order (seller)
Order 1 ── * OrderStatusHistory
User 1 ── * RefreshToken
```

`inventory_items.quantity` and money values use PostgreSQL `NUMERIC`; quantities
allow three decimal places and prices two. Foreign keys, unique constraints,
checks, and indexes are defined in the migrations. Hibernate runs in
`validate` mode and must not be used to create/alter the schema.

## End-to-end workflow

1. A user registers with personal credentials and one business profile. The
   current UI creates businesses with both buying and selling enabled; an
   authorized user can later change the capability flags in Business settings.
2. The seller creates a product or supplies a case-insensitive existing SKU
   while creating an inventory batch. The batch is scoped to the seller's
   business; its status is `OUT_OF_STOCK` at zero, `LOW_STOCK` for quantities
   from greater than zero through 10, and `ACTIVE` above 10. Expiry is stored
   separately and does not determine inventory status.
3. The seller creates one or more listings against the batch. Each listing
   quantity must be positive, no greater than the batch stock, and all active
   listing quantities together may not exceed available stock. Listing
   creation, editing, pausing or cancellation does not deduct stock.
4. A buyer searches active, available, non-expired offers and places an order.
   The backend validates buyer capability, prevents self-purchase, checks each
   requested quantity and rejects mixed-seller orders. It snapshots product
   name and price and records `PENDING`.
5. Pending orders do not reserve or deduct stock. This means multiple pending
   orders can individually pass placement validation against the same stock.
6. The seller reviews its incoming order and accepts or rejects it. Acceptance
   rechecks current listing and inventory state. It locks inventory rows in
   deterministic ID order, verifies all lines before writing, then deducts
   stock, adjusts listing quantities/statuses, records history and changes the
   order to `ACCEPTED` in one transaction. If any line cannot be fulfilled,
   the acceptance fails with no partial deduction.
7. The buyer may cancel only a pending order; the seller may reject only a
   pending order. Neither transition deducts stock. The seller may complete an
   accepted order. Invalid transitions return a conflict.
8. Dashboard metrics and order history are refreshed from business-scoped
   backend queries. Verify that pending orders leave stock unchanged and that
   accepted orders reduce it.

## Authentication and authorization

- Registration creates a user and business; the password is encoded using
  BCrypt. Login returns a signed access JWT with user ID as subject and role
  claim, valid for 15 minutes by default, plus a random refresh token in an
  HTTP-only, `SameSite=Strict` cookie scoped to `/api/auth`.
- Protected API requests send `Authorization: Bearer <access-token>`. The JWT
  filter verifies the signature/expiry, reloads the user, and rejects inactive
  accounts. API services derive the business from this authenticated user; do
  not accept a client-supplied business ID as the owner identity.
- The backend refresh endpoint hashes the presented cookie token, verifies
  expiry/revocation, revokes it, then issues a replacement access token and
  refresh cookie. Logout revokes the token if present and clears the cookie.
- The frontend stores the access JWT in `localStorage`, does not currently call
  `/api/auth/refresh` automatically, and clears local state after a 401. The
  user must sign in again after access-token expiry.
- `APP_JWT_SECURE_COOKIE` is false in local development. Use HTTPS, secure
  cookies, managed secrets and a deliberate CSRF/CORS design before deployment.
  The current stateless chain disables CSRF, which must be reviewed before
  relying on cookie-authenticated requests in production.
- The authenticated user's business is the scope for private inventory,
  dashboard data, buyer/seller order access, and seller listing management.
- Buying and selling are controlled by business capability flags. Seller and
  buyer permissions are enforced in backend services; hiding/disabling controls
  in the UI is only a usability aid.
- Marketplace discovery is available to authenticated businesses with buyer or
  seller capability; public business profile reads are distinct from private
  `/api/businesses/me`.
- `ADMIN` is not a global authorization bypass in this MVP. Marketplace browse
  has an admin exception; most product, inventory, listing-management and order
  operations still require the associated business capability. There is no
  platform user-management endpoint.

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

## API endpoint map

The API base URL in local Compose is `http://localhost:8080`. All routes below
require an access JWT unless marked **public**. The legacy `/products` and
`/inventory` prefixes intentionally do not include `/api`; Vite proxies both.
Payload examples, filters, validation and response examples are in
[`API_CONTRACT.md`](API_CONTRACT.md).

| Method and path | Purpose / access |
|---|---|
| `GET /api/health` | Public health check. |
| `POST /api/auth/register` | Public; creates user/business and issues access JWT plus refresh cookie. |
| `POST /api/auth/login` | Public; issues tokens. |
| `POST /api/auth/refresh` | Public route using the HTTP-only refresh cookie; rotates it. |
| `POST /api/auth/logout` | Public route; revokes refresh token if provided and clears cookie. |
| `GET /api/auth/me` | Authenticated current-user response. |
| `GET /api/businesses/me`, `PUT /api/businesses/me` | Authenticated own business profile read/update. |
| `GET /api/businesses/{id}` | Public business profile. |
| `GET /products`, `GET /products/{id}` | Authenticated product catalog browse/detail; `q`, `category`, `page`, `size`, `sort`. |
| `POST /products`, `PUT /products/{id}` | Seller-capability create/update; only creating business can update. |
| `GET /inventory` | Authenticated seller's own batches; paginated/sortable. |
| `POST /inventory`, `GET /inventory/{id}`, `PUT /inventory/{id}`, `DELETE /inventory/{id}` | Seller-capability batch operations, scoped to owner; deletion fails while referenced by a listing. |
| `GET /api/listings` | Authenticated buyer/seller marketplace search: `search`, `category`, `city`, `businessId`, price/discount, sort and pagination filters. |
| `GET /api/listings/mine` | Seller's listings, including manageable paused and historical records. |
| `GET /api/listings/{id}` | Authenticated listing details; the seller owner needs seller capability, other businesses need marketplace capability. |
| `POST /api/listings`, `PUT /api/listings/{id}` | Seller-owned listing create/update, with inventory and aggregate active-quantity checks. |
| `PATCH /api/listings/{id}/status`, `DELETE /api/listings/{id}` | Seller pause/activate or close listing (delete is a soft status change). |
| `POST /api/orders` | Buyer places a pending order; one seller per order. |
| `GET /api/orders`, `GET /api/orders/{id}` | Own buyer/seller orders/details; list accepts `view=BUYER|SELLER|ALL`, page and size. |
| `POST /api/orders/{id}/accept`, `/reject`, `/cancel`, `/complete` | Seller/buyer lifecycle actions, enforced by business role and state. |
| `GET /api/dashboard/summary`, `/recent-orders`, `/inventory-summary`, `/listing-summary` | Authenticated business-scoped dashboard data; recent orders are paginated. |
| `POST /api/uploads/images` | Authenticated multipart upload; part name `file`, validated JPEG/PNG. |
| `GET /uploads/{generated-filename}` | Public image serving; URL is returned by upload API. |

Successful API responses use `success`, `message`, `data`, and `timestamp`.
Failures use `success: false`, `message`, `errors`, and `timestamp`. A page's
`data` contains `content`, `page`, `size`, `totalElements`, and `totalPages`.
Common statuses include 400 validation, 401 unauthenticated, 403 forbidden,
404 not found, 409 domain conflict, 413 upload too large, and 415 unsupported
image content.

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

Additional runtime configuration wired by Compose or `application.properties`:

| Variable/property | Purpose | Current local behavior |
|---|---|---|
| `SPRING_DATASOURCE_URL` | JDBC URL | Compose uses `jdbc:postgresql://postgres:5432/${POSTGRES_DB}`; host default is `127.0.0.1:5433`. |
| `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD` | Database credentials | Compose derives these from `POSTGRES_USER` and `POSTGRES_PASSWORD`; the properties file retains local defaults. |
| `APP_CORS_ALLOWED_ORIGINS` | Allowed browser origin list | Compose uses `http://localhost:5173`; `CorsProperties` reads `app.cors.allowed-origins`. |
| `UPLOADS_DIRECTORY` | Filesystem destination | Compose uses `/app/uploads`; Java local default is `./uploads`. |
| `UPLOADS_PUBLIC_BASE_URL` | Public URL prefix in upload response | Compose uses `http://localhost:8080/uploads`; Java default is the same. |
| `VITE_API_PROXY_TARGET` | Vite development proxy destination | Compose uses `http://backend:8080`; local Vite defaults to `http://localhost:8080`. |
| `APP_JWT_ACCESS_TOKEN_MINUTES` | Access JWT lifetime | Default in `application.properties` is 15 minutes. |
| `APP_JWT_REFRESH_TOKEN_DAYS` | Refresh cookie/token lifetime | Default is 30 days. |
| `APP_JWT_SECURE_COOKIE` | Add `Secure` to refresh cookie | Default is `false` for local HTTP only. |

`.env` is ignored by Git. Never commit a real `.env`, credentials, JWT signing
key, database dump, or uploaded customer data. `docker compose down` preserves
named volumes; `docker compose down -v` deletes them and must not be used without
an explicit backup and approval.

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

## How to change the system

### Add a backend API

1. Find the existing domain package (`product`, `inventory`, `listing`, etc.)
   and reuse its controller/service/repository/DTO pattern.
2. Agree on the endpoint, request/response fields, authorization, error
   behavior and pagination before changing shared API behavior.
3. Add a validated request DTO and response DTO. Keep JPA entities internal.
4. Put ownership, capability checks and domain rules in the service. Derive
   business ownership from the authenticated `User`; never trust a submitted
   owner ID. Use `@Transactional` for multi-row writes and repository locks for
   concurrency-sensitive flows.
5. Add or update a repository query for data access. Scope private queries by
   business ID and use deterministic lock ordering when a transaction locks
   multiple inventory rows.
6. Return `ApiResponse<T>` (and `PageResponse<T>` for pages). Reuse
   `ApiException` and `GlobalExceptionHandler`; preserve meaningful 400/403/
   404/409/413/415 responses.
7. If the schema changes, add the next forward-only Flyway migration. Never
   edit V1-V6 after they have been applied. Add a PostgreSQL 16 Testcontainers
   test that verifies both Flyway migration and Hibernate validation.
8. Add tests for authorization, business isolation, validation, boundary
   values and transaction behavior. Update `docs/API_CONTRACT.md` and this
   guide if public behavior or a business rule changed.

Run the backend suite from the repository root:

```powershell
.\backend\mvnw.cmd -f backend\pom.xml clean test
```

### Add a frontend feature

1. Add or extend the DTO types in `frontend/src/types.ts` to match the actual
   Java DTO and API response.
2. Call the relative backend route through `request()` in `frontend/src/api.ts`;
   do not issue fetches directly from feature components unless there is a
   clear reason. Use `uploadImage()` for image files.
3. Add the view/component and interactions in `frontend/src/App.tsx`, following
   the existing loading, error, empty and success-notice patterns.
4. Keep business authorization server-side. UI capability checks only hide or
   disable controls; they do not secure endpoints.
5. Add styling in `frontend/src/styles.css` and keep the layout responsive.
   There is currently no frontend unit-test runner configured.
6. Build/type-check:

```powershell
docker compose build frontend
```

### Branch, commit and pull-request workflow

Use a feature or documentation branch; do not commit directly to `main`.
PowerShell example:

```powershell
git fetch origin
git switch main
git pull --ff-only origin main
git switch -c docs/short-topic
git status --short --branch
# edit, test and review the diff
git diff --check
git add docs
git commit -m "docs: describe the new workflow"
git push -u origin docs/short-topic
```

Open a pull request from the pushed branch into `main`. Review the base/head,
full diff, changed-file list, required reviews and available CI/status checks.
Do not treat an unmerged feature branch as delivered. Resolve review feedback
with follow-up commits, wait for required checks, and merge using the
repository's GitHub process. Never force-push or rewrite another developer's
branch. After merge, update local `main` with `git pull --ff-only origin main`.

## Debugging common problems

| Symptom | Check and safe next step |
|---|---|
| Docker says daemon is unavailable | Start Docker Desktop, wait for the Linux-container engine, then verify `docker version` and `docker compose version`. |
| PostgreSQL port bind fails | Check `docker compose ps`; change only `POSTGRES_HOST_PORT` in `.env` to an unused host port. The container port remains 5432. |
| Backend cannot connect to PostgreSQL | Check `docker compose logs --tail 100 postgres` and `backend`; wait for the database health check. In Compose, the DB host is `postgres`, not `localhost`. |
| `JWT_SECRET must be at least 32 characters` | Set a local-only `JWT_SECRET` of at least 32 characters. Do not copy a real deployment secret into Git or this document. |
| Flyway migration validation/checksum fails | Do not edit an applied migration or delete a volume to make the error disappear. Inspect the migration logs and target database first; coordinate a new forward migration or a backed-up isolated test database. |
| Hibernate schema validation fails | Compare the entity mapping with all applied Flyway migrations. Hibernate is configured to validate only; Flyway owns schema changes. |
| API returns 401 | Ensure login succeeded and the request has `Authorization: Bearer ...`. The UI clears the stored access JWT after expiry and requires a new sign-in. |
| API returns 403 | Check the authenticated business's `canBuy`/`canSell` capability and whether it owns the requested resource. |
| API returns 409 during listing/order action | Re-read current stock, expiry, listing availability and order status. Pending orders do not reserve stock; another accepted order may consume it first. |
| Image upload returns 413/415 | Respect configured size limits and send a decodable JPEG/PNG whose extension and declared MIME type agree. |
| Frontend API call fails or returns 502 | Check backend health/logs and the Vite proxy target. Compose uses `http://backend:8080`; local Vite defaults to `http://localhost:8080`. |
| Browser shows stale auth after restart | Sign out or clear only the ShelfSense access-token entry, then sign in again. Do not clear browser-wide data unless needed. |
| Unsure which database contains demo data | Inspect the Compose project name and named volumes before any cleanup. `docker compose down -v` deletes database and image data; never use it casually. |

## Limitations and owner checklist

- MVP only: no deployment pipeline, CI checks, observability, backups, alerting,
  operational runbooks, or production hosting configuration.
- No automatic access-token refresh in the UI; localStorage is used for access
  tokens.
- Local image storage is single-instance and public; no cloud backend or media
  lifecycle management exists.
- There is no scheduled expiry worker: expired/unavailable offers are excluded
  from marketplace results and their effective statuses are reconciled during
  seller detail/mutation flows rather than by a background job.
- Product and listing pages load bounded result sets in the current UI
  (typically the first 100); the backend supports pagination, but the UI does
  not currently provide full page navigation.
- The frontend `Page<T>` type names the current page field `number`, while the
  backend `PageResponse` serializes it as `page`. The current screens do not use
  that field for navigation; reconcile this DTO drift before adding pagination.
- Registration currently creates a business with both `canBuy` and `canSell`
  enabled in the UI. Capability management is available later in the Business
  screen; role-specific onboarding and invitations are not implemented.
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
