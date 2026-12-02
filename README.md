# ShelfSense

ShelfSense is a B2B surplus inventory marketplace. A business can track its
products and stock, publish surplus for nearby buyers, handle orders, and review
business-scoped sales and inventory dashboards.

## Project status

Backend Phases 1-5 and the Phase 6 dashboard, uploads, and frontend are merged
into `main`. Phase 6 was merged by [PR #5](https://github.com/yadav69tarun-byte/ShelfSense/pull/5).
The current release line has Flyway migrations V1-V6. See
[`docs/PROJECT_HANDOVER.md`](docs/PROJECT_HANDOVER.md) for known limitations,
branch notes, and ownership handover details.

## Stack

- Java 25 and Spring Boot 4.2
- Spring Security, JWT authentication, Spring Data JPA and JDBC
- PostgreSQL 16 and Flyway
- React 18, Vite 6 and TypeScript
- Docker Compose for local PostgreSQL, backend, and frontend services

## Run locally on Windows

Requirements: Git, Docker Desktop with Linux containers and Docker Compose.

```powershell
git clone https://github.com/yadav69tarun-byte/ShelfSense.git
Set-Location ShelfSense
Copy-Item .env.example .env
docker compose up --build -d
docker compose ps
```

Open the frontend at <http://localhost:5173>. The backend API is at
<http://localhost:8080>; PostgreSQL is exposed on host port 5433 by default.
If a host port is already in use, change `POSTGRES_HOST_PORT` in `.env`, or
follow [`docs/DEVELOPER_SETUP.md`](docs/DEVELOPER_SETUP.md) for isolated
verification and troubleshooting.

Flyway applies V1-V6 on backend startup, and Hibernate validates the resulting
schema. The PostgreSQL database and uploaded images are stored in the Compose
volumes `shelvesense_postgres_data` and `shelvesense_uploads`. To stop services
without deleting data, run `docker compose down` (do not add `-v`).

## Demonstration workflow

1. Register a business with buying and selling enabled.
2. In **Products & stock**, create a product and inventory batch.
3. In **Marketplace**, publish some of the stock and search for the listing.
4. Register or sign in as a different buyer business and place an order.
5. Return to the seller account and accept the pending order. Stock is deducted
   only when the seller accepts it.
6. Confirm the order, inventory and sales metrics on the dashboard.

Detailed Windows setup, API behavior, and troubleshooting are in
[`docs/DEVELOPER_SETUP.md`](docs/DEVELOPER_SETUP.md),
[`docs/API_CONTRACT.md`](docs/API_CONTRACT.md), and
[`docs/PROJECT_HANDOVER.md`](docs/PROJECT_HANDOVER.md). New teammates can
follow the ordered [`docs/TEAMMATE_FIRST_DAY.md`](docs/TEAMMATE_FIRST_DAY.md)
checklist.

## Verification commands

Run the backend test suite from PowerShell in the repository root:

```powershell
.\backend\mvnw.cmd -f backend\pom.xml clean test
```

Tests use PostgreSQL 16 Testcontainers and require Docker. Build the frontend
in its container with:

```powershell
docker compose build frontend
```

See [`docs/NEXT_STEPS.md`](docs/NEXT_STEPS.md) for prioritized follow-up work.

## Configuration and security

`.env.example` contains local development placeholders only. Copy it to `.env`
and keep `.env` untracked. Replace the sample PostgreSQL password and JWT
signing key with managed secrets before any shared or deployed environment.
The JWT secret must be at least 32 characters. Do not expose development
services or default credentials to an untrusted network.
