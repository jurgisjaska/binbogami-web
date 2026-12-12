## Project Context
- **Language**: JavaScript (ES6+)
- **Framework**: Vue 3 (Composition API, `<script setup>`)
- **Build Tool**: Vite (Server Port: 8191, Alias: `@` -> `src/`)
- **State Management**: Pinia
- **Styling**: Bootstrap 5 & Tabler (SCSS)
- **Dashboard Template**: https://tabler.io/dashboard
- **Icon Libraries**: Font Awesome 6 (`@fortawesome/fontawesome-free`) & Tabler Icons (`@tabler/icons-webfont`)

## Project Structure
- `e2e/`: Playwright end-to-end tests (`books.spec.js`, `categories.spec.js`, `dashboard.spec.js`, `entries.spec.js`, `locations.spec.js`, `receipts.spec.js`, `signin.spec.js`, `workspace.spec.js`) and test fixtures (`fixtures/users.js`)
- `public/`: Static assets served directly
- `src/`: Core source files
  - `api/`: Axios API client instances (`app.js`, `auth.js`, `finance.js`, `receipt.js`, `user.js`) with request/response interceptors; `index.js` barrel export
  - `assets/`: SCSS (`main.scss`), SVGs, and images
  - `components/`: Reusable UI components organized by feature (`book/`, `card/`, `category/`, `dashboard/`, `entry/`, `finance/`, `forms/`, `location/`, `pagination/`, `receipt/`, `user/`, `workspace/`)
  - `composables/`: Shared Vue composables (`useResourceForm.js`, `useResourceList.js`)
  - `layouts/`: Page layouts (`DashboardLayout.vue`, `AuthLayout.vue`, `DefaultLayout.vue`, `ErrorLayout.vue`, `WorkspaceLayout.vue`)
  - `routers/`: Router configuration, modularly split (`auth.js`, `book.js`, `category.js`, `entry.js`, `error.js`, `location.js`, `receipt.js`, `user.js`, `workspace.js`, `index.js`)
  - `stores/`: Pinia state management stores (`token.js`, `user.js`)
  - `utils/`: Shared formatting, export, and validation helpers (`amount.js`, `date.js`, `export.js`, `receipt.js`, `user.js`)
  - `views/`: Feature pages: top-level views (`AboutView.vue`, `DashboardView.vue`, `HomeView.vue`) and domain folders (`auth/`, `error/`, `finance/` [book, category, entry, location, receipt], `user/`, `workspace/`). Note: `views/book/` is deprecated in favor of `views/finance/book/`.
- `index.html`: Main HTML entry point
- `playwright.config.js`: Playwright test runner configuration
- `.env.example`: Environment variables template (`VITE_APP_URL`, `VITE_AUTH_SERVICE_URL`, `VITE_USER_SERVICE_URL`, `VITE_FINANCE_SERVICE_URL`, `VITE_RECEIPT_SERVICE_URL`)
- `package.json`: Project scripts and dependencies

## API & State Management
- **Backend API Repository**: https://github.com/jurgisjaska/binbogami
- **OpenAPI Specifications**:
  - Backend services publish OpenAPI 3.0.3 YAML specs in `internal/api/openapi/` (`common.yaml` plus per-service `<service>.yaml` files, e.g. `auth.yaml`) at https://github.com/jurgisjaska/binbogami/tree/main/internal/api/openapi.
  - Running backend services serve their own spec at `GET /openapi.yaml` and shared components at `GET /common.yaml` on their configured base URL (e.g., `VITE_AUTH_SERVICE_URL/openapi.yaml`, `VITE_USER_SERVICE_URL/openapi.yaml`, `VITE_FINANCE_SERVICE_URL/openapi.yaml`, `VITE_RECEIPT_SERVICE_URL/openapi.yaml`) so relative `$ref` links (`./common.yaml`) resolve over HTTP.
  - OpenAPI coverage is rolling out incrementally across backend services (`auth.yaml` and `receipt.yaml` are already available). When a service has an OpenAPI spec, treat it as the source of truth for endpoints, HTTP methods, request/response schemas, query parameters, and error codes; fall back to backend Go handlers only when a service spec does not yet exist.
- **JSON Format & Case Conversion**: Backend API uses `snake_case` JSON. Axios clients wrap instances with `axios-case-converter` (`applyCaseMiddleware`), automatically converting between frontend `camelCase` and backend `snake_case`.
- **API Clients**: Axios clients (`appApi`, `authApi`, `financeApi`, `receiptApi`, `userApi`) created in `@/api` and injected globally in `main.js` via `app.provide()`.
- **Interceptors**:
  - `appApi`, `financeApi`, `receiptApi`, and `userApi` attach `Bearer` token to request headers for `v1/` routes.
  - 401 responses on authenticated clients automatically clear `token` and `user` stores and redirect to `/signin`.
  - 500+ status codes redirect to the `error_500` route across all clients.
- **State & Storage**:
  - `useTokenStore`: Decodes JWT tokens via `jwt-decode` and syncs with `localStorage['binbogami_token']`.
  - `useUserStore`: Stores user profile details and syncs with `localStorage['binbogami_user']`.

## Development Workflow
- **Development Server**: Run `npm run dev` to start the local Vite server (default port 8191).
- **Production Build**: Run `npm run build` to build the app for production.
- **Preview Build**: Run `npm run preview` to locally preview the production build.
- **Linting**: Run `npm run lint` to lint and auto-fix code style issues using ESLint.
- **Formatting**: Run `npm run format` to format files in the `src/` directory using Prettier.
- **Testing**:
  - Run `npm run test:e2e` to execute Playwright end-to-end tests headless.
  - Run `npm run test:e2e:ui` to run Playwright tests in interactive UI mode.

## Git, Branching & Commits
- **Branching**:
  - Branch off an up-to-date `main` for new work; do not commit directly to `main` unless explicitly requested.
  - Use `<type>/<short-kebab-description>` naming:
    - `feature/` — new functionality (e.g., `feature/receipt-upload`)
    - `fix/` — bug fixes (e.g., `fix/auth-token-redirect`)
    - `refactor/` — internal restructuring without behavior changes (e.g., `refactor/finance-table-slots`)
    - `chore/` — tooling, dependencies, or documentation (e.g., `chore/upgrade-dependencies`)
- **Commit Messages**:
  - Match the repository's descriptive present-tense style using a clear leading verb (`Add`, `Update`, `Fix`, `Integrate`, `Refactor`, `Remove`), with backticks around key identifiers only when helpful. Do not use prefixes (such as `feat:` or `fix:`).
  - Keep the subject line concise (aim for ≤72 characters) and focused on the primary change — avoid listing every modified file or minor detail in the subject.
  - Use an optional short body (after a blank line) for secondary details or to explain *why* when not obvious from the diff.
  - Keep commits atomic: one logical change per commit.
  - Examples:
    - `Add CategoryIconButton component for finance tables`
    - `Integrate axios-case-converter for API requests`
    - `Update dependencies and fix audit vulnerabilities`
- **Commit & Push Guardrails**:
  - Before committing, run `npm run lint` and `npm run build` (and `npm run test:e2e` when modifying auth or critical user flows).
  - Stage only files relevant to the task; never use `git add -A` blindly or commit untracked local artifacts (e.g., `.DS_Store`, `.env`, `dist/`, `playwright-report/`, `test-results/`).
  - Never commit automatically, push to `origin`, amend pushed commits, or force-push unless explicitly requested by the user.

## Coding Standards
- **Composition API**: Always use Vue 3 Composition API style with `<script setup>`.
- **Dynamic Layouts & Route Meta**:
  - Page layouts are resolved dynamically in `App.vue` via route meta (`meta.layout`).
  - When adding new routes, specify the appropriate layout component (e.g., `DashboardLayout`, `AuthLayout`, `DefaultLayout`, or `ErrorLayout`) in the route's `meta.layout` property.
  - Specify `meta.title` and `meta.navigation` (e.g. `'books'`, `'locations'`, `'categories'`, `'entries'`, `'receipts'`, `'workspace'`) to control active navbar state in `Navigation.vue`.
- **Component Naming**:
  - Views should be named using PascalCase with a `View` suffix (e.g., `SettingsView.vue`, `BooksView.vue`).
  - Layouts should be named using PascalCase with a `Layout` suffix (e.g., `AuthLayout.vue`).
  - Reusable components should be named using PascalCase (e.g., `Navigation.vue`, `BookForm.vue`).
- **Store Naming**:
  - Follow the convention `use[Name]Store` for Pinia store hooks (e.g., `useUserStore`, `useTokenStore`).
- **Styling**:
  - Prefer using Bootstrap 5 and Tabler helper utility classes in markup.
  - Keep custom styles scoped inside components `<style scoped>` or in `@/assets/main.scss`.

## Agent Instructions
- Verify changes by running `npm run lint` and `npm run build` when making significant edits; run `npm run test:e2e` when modifying auth or critical user flows.
- Keep components focused and reusable.
- Follow the existing API integration pattern using the shared Axios clients in `@/api`.
- Check the backend service's OpenAPI spec (`GET /openapi.yaml` and `GET /common.yaml` on the running service, or `internal/api/openapi/` in https://github.com/jurgisjaska/binbogami) before adding or modifying API calls or Playwright E2E route mocks; fall back to backend Go handlers only for services without a spec yet.
- Always use Go when writing helper scripts for agents.
- Follow Tabler design and style as close as possible, if components already styled do not invent new things.
- When generating fixtures and other demo data always use Stargate SG-1 theme.
- When visual inspection in the browser requires signing in, use the backend fixture accounts from https://github.com/jurgisjaska/binbogami (mirrored in `e2e/fixtures/users.js`).
