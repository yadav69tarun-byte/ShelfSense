# ShelfSense

ShelfSense is a B2B surplus inventory marketplace. Businesses can manage stock,
publish surplus listings, place and fulfill orders, and review business-scoped
inventory and sales dashboards.

## Stack

- Java 25, Spring Boot 4.2, Spring Security, Flyway
- PostgreSQL 16
- React, Vite, TypeScript
- Docker Compose for local services

## Run locally

Requirements: Docker Desktop with Compose enabled.

1. Copy the example environment file and keep its values local:

   ```powershell
   Copy-Item .env.example .env
   ```

2. Start PostgreSQL, the API, and the Vite frontend:

   ```powershell
   docker compose up --build
   ```

3. Open [http://localhost:5173](http://localhost:5173) and register a business.
   The API is available at [http://localhost:8080](http://localhost:8080);
   PostgreSQL is exposed on port `5433` by default (configurable with
   `POSTGRES_HOST_PORT`).

Flyway applies migrations V1–V6 at backend startup. Uploaded JPEG/PNG images
are persisted in the `shelvesense_uploads` volume and served from
`http://localhost:8080/uploads/`. The database is persisted in
`shelvesense_postgres_data`.

## End-to-end demonstration

1. Register a business with buying and selling enabled.
2. In **Products & stock**, add a product and an inventory batch. Product and
   listing images can be uploaded in their respective forms.
3. Open **Marketplace**, publish surplus from the batch, and confirm the new
   card appears in the active listings.
4. Register another business in a private browser window (or sign out first),
   request an order from that listing, and sign back in as the seller.
5. In **Orders**, accept the pending order. Inventory is deducted atomically
   only at acceptance, and the dashboard totals update accordingly.
6. Complete or cancel orders from the corresponding buyer/seller account.

For an automated backend verification:

```powershell
.\backend\mvnw.cmd -f backend\pom.xml clean test
```

Tests use PostgreSQL 16 Testcontainers and require Docker. The frontend build
can be checked with `docker compose build frontend`.

## Configuration and security

`.env.example` contains development-only values. Never use these credentials
or the example JWT signing key outside local development; replace them with
managed secrets for a deployment. Upload size defaults to 5 MB and can be
changed with `UPLOADS_MAX_FILE_SIZE` and `UPLOADS_MAX_REQUEST_SIZE`.

See [docs/API_CONTRACT.md](docs/API_CONTRACT.md) for API routes and payloads.
