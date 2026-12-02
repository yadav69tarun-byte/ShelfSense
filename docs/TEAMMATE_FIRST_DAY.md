# ShelfSense teammate — first-day checklist

This checklist is for a developer who has not previously worked on ShelfSense.
Follow it in order. It avoids deleting shared data and ends with a complete
seller-to-buyer demonstration plus a safe first contribution workflow.

## 1. Confirm access and repository state

- [ ] Confirm access to the `yadav69tarun-byte/ShelfSense` GitHub repository.
- [ ] Install Git for Windows and Docker Desktop with the WSL 2 backend and
  Linux containers enabled.
- [ ] Start Docker Desktop and wait for its engine to become ready.
- [ ] Clone the default branch and inspect its state:

  ```powershell
  git clone https://github.com/yadav69tarun-byte/ShelfSense.git
  Set-Location ShelfSense
  git status --short --branch
  git log --oneline --first-parent -12
  ```

- [ ] Confirm the checkout is on `main` and clean before starting. If it is not
  clean, stop and understand the local changes; do not discard another
  developer's work.
- [ ] Read, in order: [`README.md`](../README.md),
  [`PROJECT_HANDOVER.md`](PROJECT_HANDOVER.md),
  [`DEVELOPER_SETUP.md`](DEVELOPER_SETUP.md),
  [`API_CONTRACT.md`](API_CONTRACT.md), and
  [`NEXT_STEPS.md`](NEXT_STEPS.md).
- [ ] Confirm current open PRs, required checks and branch-protection rules on
  GitHub. Historical feature branches are not proof of active or unfinished
  work.

## 2. Configure and start the application

- [ ] Create a local environment file. Do not commit it:

  ```powershell
  Copy-Item .env.example .env
  git check-ignore -v .env
  git status --short
  ```

- [ ] Keep the example credentials local only. Do not enter real deployment
  credentials into `.env.example`, source code, screenshots, issues or PR text.
- [ ] Check the Docker tooling:

  ```powershell
  docker version
  docker compose version
  ```

- [ ] Start ShelfSense:

  ```powershell
  docker compose up --build -d
  docker compose ps
  ```

- [ ] Wait for PostgreSQL to report healthy and for backend logs to report
  `Started ShelvesenseBackendApplication`:

  ```powershell
  docker compose logs --tail 100 postgres
  docker compose logs --tail 100 backend
  ```

- [ ] Confirm the public backend health route and the protected dashboard:

  ```powershell
  curl.exe -i http://localhost:8080/api/health
  curl.exe -i http://localhost:8080/api/dashboard/summary
  ```

  The first request should succeed. The dashboard request should return 401
  without a bearer token; that is expected and confirms it is protected.
- [ ] Open <http://localhost:5173>. If any port is occupied, check which
  Compose project owns it before stopping services. Do not delete volumes.

## 3. Complete the end-to-end demonstration

Use unique email addresses. Registration and demo records persist in the
selected PostgreSQL volume.

- [ ] Register a seller. The current registration UI enables both buying and
  selling capabilities by default.
- [ ] Sign in and open **Products & stock**.
- [ ] Create a product with a unique SKU.
- [ ] Add an inventory batch with a positive unit price, quantity, batch number
  and (optionally) a future expiry date.
- [ ] Optionally upload a valid JPEG or PNG and attach the returned image to the
  product or listing.
- [ ] Open **Marketplace**, publish a listing from that inventory batch, and
  confirm it appears in search.
- [ ] Open a separate browser profile or private window and register a different
  buyer business. The current UI enables buying and selling for it by default.
- [ ] Search for the seller's listing and place an order.
- [ ] Return to the seller account and open **Orders**. Confirm that the
  pending order has **not** reduced stock.
- [ ] Accept the pending order. Confirm that stock decreases by the accepted
  quantity only after acceptance.
- [ ] Refresh the dashboard and verify the inventory, order status and sales
  metrics. Open order details and inspect its status history.
- [ ] Confirm that the buyer can see its own order and the seller can see the
  received order. Do not test access with another person's real account.

## 4. Learn and validate the codebase

- [ ] Trace one request in each layer: a controller, its service, repository,
  entity/DTO and Flyway migration. Start with `order` or `listing`.
- [ ] Review the relationship/schema summary and locking rules in
  [`PROJECT_HANDOVER.md`](PROJECT_HANDOVER.md).
- [ ] Run the complete backend suite. Docker must be running because tests use
  PostgreSQL 16 Testcontainers:

  ```powershell
  .\backend\mvnw.cmd -f backend\pom.xml clean test
  ```

- [ ] Review Surefire output under `backend\target\surefire-reports`; confirm
  failures/errors are zero.
- [ ] Build/type-check the frontend:

  ```powershell
  docker compose build frontend
  ```

- [ ] Inspect the Flyway scripts under
  `backend\src\main\resources\db\migration`. Never edit a migration that has
  already been applied; add a new version instead.
- [ ] Note verified setup issues or code/API-contract drift for a small PR.
  Avoid broad refactors during onboarding.

## 5. Make the first change safely

- [ ] Fetch current `main` and create a topic branch:

  ```powershell
  git fetch origin
  git switch main
  git pull --ff-only origin main
  git switch -c docs/first-day-follow-up
  ```

- [ ] Keep the first contribution focused. For a backend behavior change, add
  a test (use PostgreSQL/Testcontainers for schema, query or transaction
  behavior). For a frontend change, keep API types aligned with backend DTOs.
- [ ] Update relevant documentation and run the narrowest applicable
  validation, then the full backend suite/frontend build when the change
  touches shared workflows.
- [ ] Review the exact diff:

  ```powershell
  git status --short
  git diff --check
  git diff
  ```

- [ ] Commit with a clear message, push the branch, and open a PR into `main`:

  ```powershell
  # Replace this path with the files you actually changed.
  git add docs/PROJECT_HANDOVER.md
  git commit -m "docs: explain first-day setup follow-up"
  git push -u origin docs/first-day-follow-up
  ```

- [ ] In the PR, state the behavior changed, tests/builds run, and any known
  limitations. Verify the base is `main`, review all changed files, address
  feedback and wait for required checks before merge.
- [ ] Never force-push, commit directly to `main`, delete historical branches,
  or use `docker compose down -v` without an explicit data backup and approval.

## End-of-day acceptance

- [ ] ShelfSense runs locally from the documented checkout.
- [ ] You completed the seller listing → buyer order → seller acceptance flow
  and observed stock deduction only at acceptance.
- [ ] Backend tests and frontend build results are recorded.
- [ ] You can identify the owning backend package, frontend module, API route
  and migration for a small feature.
- [ ] Any follow-up issues are written down with reproduction steps, expected
  behavior and the relevant API/docs link.
- [ ] You know which PostgreSQL and uploads volumes belong to this checkout and
  have preserved them.
