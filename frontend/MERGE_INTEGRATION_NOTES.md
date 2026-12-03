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

## Integration status — not yet complete

This is a source-level merge, not a claim that every UI action is already connected to
the Spring Boot API. The Stitch export contains a mock/demo-oriented client contract
that differs from the current Spring Boot backend in several places:

- The backend wraps normal JSON responses in `{ success, message, data, timestamp }`;
  parts of the Stitch client currently expect flat response objects.
- Backend authentication is under `/api/auth`, and registration/login response shapes
  must be mapped to the backend `AuthResponse` DTO. The backend refresh token is an
  HttpOnly cookie; the frontend must not expect to read it.
- The Stitch client references unsupported endpoints such as `/api/auth/demo`,
  `/api/auth/mode`, and `/api/business`.
- The backend business profile routes are `/api/businesses/me` (GET/PUT).
- Backend inventory, listings and orders use the DTOs and status enums defined in
  `backend/src/main/java/...`; Stitch's current UI types/status values are not identical.
- The backend listing browse endpoint supports `search`, `category`, `city`,
  `minPrice`, `maxPrice`, `minDiscount`, `page`, `size`, `sortBy`, and `sortDirection`.
- Seller-owned listings are retrieved through `/api/listings/mine`.
- Backend order status updates use `PATCH /api/orders/{id}/status`.

Before production use, update `frontend/src/api.ts` and `frontend/src/types.ts` to match
the actual backend DTOs and unwrap the `data` property consistently. Remove demo-only
flows or implement them only if the backend later supports them. Do not change backend
routes to fit the demo client without coordinating the API contract.

## Important

The previous Stitch export included an Express JSON-file demo server (`server.ts`).
It has intentionally not been copied into this repository because ShelfSense already
has a Spring Boot backend and must not run a second competing backend.
