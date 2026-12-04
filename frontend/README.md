# ShelfSense frontend

The frontend is a React, TypeScript, and Vite application. Use Node.js 20.19+
or 22.12+ (including newer releases) and npm. The current dependencies were
validated with Node.js 26.14.0 and npm 11.21.3.

## Install and validate

Run these commands from `frontend\` in PowerShell:

```powershell
npm.cmd ci
npm.cmd run lint
npm.cmd run build
```

`lint` runs the configured TypeScript check. `build` runs the TypeScript check
and creates production assets in `dist\`.

To start the Vite development server:

```powershell
npm.cmd run dev
```

The server listens on port 5173. It proxies `/api`, `/products`, `/inventory`,
and `/uploads` to
`http://localhost:8080` by default. Set `VITE_API_PROXY_TARGET` when the backend
uses a different address. The backend must be started separately.

Frontend-to-backend API integration is incomplete; see
[`MERGE_INTEGRATION_NOTES.md`](MERGE_INTEGRATION_NOTES.md).
