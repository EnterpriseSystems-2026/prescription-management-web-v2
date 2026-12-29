# Drugs 4U Prescription Management Web App (v2)

COMP70047 Enterprise Systems MSc project — Clean Next.js 15 + TypeScript staff workstation implementing the KAN-22 wireframes and consuming `prescription-management-clean-api` over a same-origin `/api/v1/*` proxy.

## Live Hosting & Companion Repositories

| Component | Live URL / Repository | Hosting Tier |
|---|---|---|
| **Live Staff Web App** | https://prescription-management-web-v2.chamara-iresh.workers.dev | Cloudflare Workers Free |
| **Clean API (.NET 10)** | https://prescription-management-clean-api.onrender.com · [Repo](https://github.com/EnterpriseSystems-2026/prescription-management-clean-api) | Render Free (Docker) |
| **Playwright E2E (v2)** | [EnterpriseSystems-2026/prescription-management-e2e-v2](https://github.com/EnterpriseSystems-2026/prescription-management-e2e-v2) | GitHub Actions Free |

## Features
- **Staff Sign-In & Workspace Selection** (`__Host-pms` cookie + CSRF + `X-Context-Version` enforcement)
- **Counter Workspace (Screens 01–05, 08)**: Customer lookup & verification, allergies/conditions/medication history, live availability check, DOB verification, FEFO confirmation, frozen receipt, and request recovery
- **Inventory Workspace (Screen 06)**: Store-scoped physical vs usable stock and batch expiry table (Counter denied)
- **Reports Workspace (Screen 07)**: Manager/Admin completed prescription reconciliation with store-local date filters
- **Administrator Audit Workspace**: Bounded read-only audit trail review

## CI/CD & Auto-Deployment (`main`)

- **GitHub Actions (`.github/workflows/deploy.yml`):** Runs `npm ci`, `npm run typecheck`, and `npm run build:cf` on every push/PR, and automatically deploys to Cloudflare Workers (`npx wrangler deploy`) on push to `main` or manual `workflow_dispatch`.
- **One-time GitHub Secret setup for auto-deploy:** In **Settings → Secrets and variables → Actions**, add:
  - `CLOUDFLARE_API_TOKEN` (Cloudflare API token with `Workers Scripts: Edit`)
  - `CLOUDFLARE_ACCOUNT_ID` (`94c8fb433c0886433eadaa84fe829a1d`)
- **Manual local deploy:** `npm run deploy:cf`

## Run Locally

```powershell
$env:API_BASE_URL = "https://localhost:7100"
$env:NODE_TLS_REJECT_UNAUTHORIZED = "0"
npm install
npm run dev
```

Open `http://localhost:3000`.
