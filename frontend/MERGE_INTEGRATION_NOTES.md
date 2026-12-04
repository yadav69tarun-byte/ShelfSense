# Frontend merge notes

The Stitch-generated React UI has been placed in this repository's `frontend/` directory.
The existing `backend/`, `docs/`, root Docker Compose configuration, and backend configuration
have been retained.

## Run

From the repository root:

```powershell
docker compose up --build
```

Or run the frontend separately:

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run dev
```

The Vite development server proxies `/api`, `/products`, `/inventory`, and
`/uploads` to `http://localhost:8080` by default. Docker Compose can override
this using `VITE_API_PROXY_TARGET`.

## Integration status

Authentication is connected to the Spring Boot API. Registration submits user and
business details to `POST /api/auth/register`; buyer and seller are optional,
independent business capabilities. Neither, either, or both can be enabled during
registration, and capabilities can be changed later through the business profile.
Login uses `POST /api/auth/login`. Responses are unwrapped from the standard envelope,
and the authenticated business profile is loaded from `GET /api/businesses/me`.

Access tokens are held in memory. Refresh and logout use `POST /api/auth/refresh`
and `POST /api/auth/logout` with browser credentials enabled; the refresh token is
handled only by the backend's HttpOnly cookie. The UI does not call the unsupported
`/api/auth/mode` endpoint.

Products and inventory are connected to the business-scoped backend endpoints:
`GET/POST /products`, `GET/PUT /products/{id}`, `GET/POST /inventory`,
`GET/PUT/DELETE /inventory/{id}`. Inventory writes reference an existing
business-owned `productId`; they do not create products implicitly.

The marketplace reads active listings from `GET /api/listings`; seller management
uses `GET /api/listings/mine`. Listing creation is linked to a real inventory item
and uses `inventoryItemId`, `quantityAvailable`, `discountedPrice`, `reason`, and
optional `imageUrl`. Supported seller changes use `PUT /api/listings/{id}`,
`PATCH /api/listings/{id}/status`, and `DELETE /api/listings/{id}`. Backend
ownership and stock validation remain authoritative.

Order placement and management are not integrated in this phase. The existing
order UI and request helpers still require a separate contract-alignment phase;
do not treat them as validated workflows.

## Important

The previous Stitch export included an Express JSON-file demo server (`server.ts`).
It has intentionally not been copied into this repository because ShelfSense already
has a Spring Boot backend and must not run a second competing backend.
