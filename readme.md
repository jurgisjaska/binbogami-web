# Web @ Binbogami

Web application for the Binbogami personal finance management tool.

## Backend API & OpenAPI Specifications

Backend services live in [jurgisjaska/binbogami](https://github.com/jurgisjaska/binbogami) and are configured via `.env` (see `.env.example`):

- `VITE_APP_URL` (default `http://localhost:8101`)
- `VITE_AUTH_SERVICE_URL` (default `http://localhost:8102`)
- `VITE_USER_SERVICE_URL` (default `http://localhost:8103`)
- `VITE_FINANCE_SERVICE_URL` (default `http://localhost:8104`)
- `VITE_RECEIPT_SERVICE_URL` (default `http://localhost:8105`)

Backend services publish OpenAPI 3.0.3 YAML specifications in [`internal/api/openapi/`](https://github.com/jurgisjaska/binbogami/tree/main/internal/api/openapi) (`common.yaml` plus per-service specs such as `auth.yaml`). Running services serve their specification at `GET /openapi.yaml` and shared components at `GET /common.yaml` on their configured base URL.
