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
cd frontend
npm install
npm run dev
```

The Vite development server proxies `/api` and `/uploads` to `http://localhost:8080`
by default. Docker Compose can override this using `VITE_API_PROXY_TARGET`.

## Integration status — partially complete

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

Other UI workflows are not yet fully integrated. The Stitch export contains a
mock/demo-oriented client contract that differs from the current Spring Boot backend:

- The backend wraps normal JSON responses in `{ success, message, data, timestamp }`;
  listing and order client contracts still need to be checked against their DTOs.
- The backend business profile routes are `/api/businesses/me` (GET/PUT); profile
  capability updates use the supported `PUT` operation.
- The Stitch client previously referenced unsupported endpoints such as
  `/api/auth/demo`, `/api/auth/mode`, and `/api/business`; those authentication
  flows have been removed or replaced with supported routes.
- Backend inventory, listings and orders use the DTOs and status enums defined in
  `backend/src/main/java/...`; Stitch's current UI types/status values are not identical.
- The backend listing browse endpoint supports `search`, `category`, `city`,
  `minPrice`, `maxPrice`, `minDiscount`, `page`, `size`, `sortBy`, and `sortDirection`.
- Seller-owned listings are retrieved through `/api/listings/mine`.
- Backend order status updates use `PATCH /api/orders/{id}/status`.

Continue integration by mapping listing and order requests, responses, and types to
the backend contracts. Do not change backend routes to fit the demo client without
coordinating the API contract.

## Important

The previous Stitch export included an Express JSON-file demo server (`server.ts`).
It has intentionally not been copied into this repository because ShelfSense already
has a Spring Boot backend and must not run a second competing backend.
