# Developer setup (Windows)

This guide is written for a clean Windows checkout using PowerShell and Docker
Desktop. It does not require Java, Maven, Node.js, or PostgreSQL installed on
the host for the normal Docker workflow.

For a step-by-step first day including the end-to-end seller/buyer demo and
first PR workflow, see [`TEAMMATE_FIRST_DAY.md`](TEAMMATE_FIRST_DAY.md).

## Prerequisites

1. Install Git for Windows.
2. Install Docker Desktop, enable the WSL 2 backend, and use Linux containers.
3. Start Docker Desktop and wait for the engine to report ready.
4. Ensure host ports 5173, 8080, and 5433 are available. PostgreSQL's host port
   can be changed with `POSTGRES_HOST_PORT`; the frontend/backend mappings are
   currently 5173 and 8080.

Check Docker from PowerShell:

```powershell
docker version
docker compose version
```

## Clone and configure

```powershell
git clone https://github.com/yadav69tarun-byte/ShelfSense.git
Set-Location ShelfSense
git status --short --branch
Copy-Item .env.example .env
```

Use the development-only values in `.env.example` only for local use. If port
5433 is occupied, edit `.env` and set `POSTGRES_HOST_PORT` to an available host
port. Do not change the Compose-internal database port 5432. Keep `.env`
untracked; Git ignores it.

To keep a verification checkout's named volumes separate from any other
ShelfSense checkout, use a unique Compose project name:

```powershell
docker compose -p shelvesense-handover up --build -d
```

Compose project names prefix named volumes, so this creates isolated
`shelvesense-handover_*` volumes. Do not use `docker compose down -v`. If ports
5173 or 8080 are already occupied, stop the other ShelfSense services with
`docker compose stop` from their own checkout (this preserves its database and
uploads volumes), then start them again with `docker compose start` when done.

## Confirm startup

```powershell
docker compose -p shelvesense-handover ps
docker compose -p shelvesense-handover logs --tail 100 postgres
docker compose -p shelvesense-handover logs --tail 100 backend
```

Wait for PostgreSQL to be healthy and for the backend log to include
`Started ShelvesenseBackendApplication`. The backend validates and applies
Flyway V1-V6 at startup. The frontend is served at
<http://localhost:5173>; the API is at <http://localhost:8080>.

Check the public health endpoint and the protected API:

```powershell
curl.exe -i http://localhost:8080/api/health
curl.exe -i http://localhost:8080/api/dashboard/summary
```

The health endpoint should return success. An unauthenticated dashboard request
should return 401; that confirms the route is protected, not that the backend is
unavailable.

## Demonstration workflow

1. Open <http://localhost:5173> and register a seller business with buying and
   selling enabled. Use a unique user email and business email.
2. Sign in, open **Products & stock**, and add a product. Optionally upload a
   valid JPEG or PNG product image.
3. Add an inventory batch for the product with quantity, unit price, batch
   number, and an optional future expiry date.
4. Open **Marketplace**, select the batch, choose a listing quantity no greater
   than stock, set a discounted price, optionally upload a listing image, and
   publish.
5. In a separate browser profile, register a buyer business with buying
   enabled. Search for the seller listing and place an order.
6. Sign back in as the seller and open **Orders**. Confirm that the pending
   order has not yet reduced the inventory quantity. Accept it.
7. Confirm stock has decreased by the order quantity, the order is accepted,
   and dashboard inventory, orders, low-stock, and sales figures have refreshed.
8. Use **Details** to review order items and status history. Complete the order
   if desired.

Registration and demo content are persisted in the selected database volume.
Use unique emails when repeating this workflow. Do not reset or delete volumes
to clean demo data unless the owner has backed them up and approved removal.

## Tests and builds

Run the complete backend suite from the repository root:

```powershell
.\backend\mvnw.cmd -f backend\pom.xml clean test
```

This uses PostgreSQL 16 Testcontainers and requires Docker Desktop. Surefire
reports are written to `backend\target\surefire-reports`.

Build the frontend's TypeScript and production assets in the Node container:

```powershell
docker compose -p shelvesense-handover build frontend
```

Alternatively, install Node.js 22, then run `npm ci` and `npm run build` from
`frontend\`.

## Stop safely

Stop and remove only the Compose containers/network while preserving database
and image data:

```powershell
docker compose -p shelvesense-handover down
```

Named volumes remain. Never append `-v` unless you have an explicit backup and
approval to delete them.

## Troubleshooting

- **Docker daemon unavailable:** open Docker Desktop, wait for the engine, and
  retry `docker version`.
- **Port already allocated:** inspect `docker compose ps` for the other
  checkout. Stop its Compose services without removing volumes; alternatively
  choose a free `POSTGRES_HOST_PORT` for the database.
- **Backend starts before the database:** Compose waits for the PostgreSQL
  health check. Inspect `docker compose -p shelvesense-handover logs postgres`
  and then backend logs.
- **Backend does not start:** inspect backend logs for a Flyway migration,
  database connection, invalid `JWT_SECRET`, or Hibernate validation error.
  Keep the database volume intact while diagnosing.
- **Registration reports an existing email:** choose new user and business
  emails; records persist in the database.
- **Image upload rejected:** use a real JPEG/PNG image, with the correct file
  extension and MIME type, within the configured size limit.
- **Browser gets 401 after waiting:** the UI currently asks you to sign in
  again after access-token expiry; it does not automatically call the backend
  refresh endpoint.
- **Do not reset data to troubleshoot:** collect logs and check the target
  Compose project/volume before taking any destructive action.
