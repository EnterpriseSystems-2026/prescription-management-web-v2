# Drugs 4U Prescription Management Web App (v2)

COMP70047 Enterprise Systems MSc project — Clean Next.js 15 + TypeScript staff workstation implementing the KAN-22 wireframes and consuming `prescription-management-clean-api` over a same-origin `/api/v1/*` proxy.

## Features
- **Staff Sign-In & Workspace Selection** (`__Host-pms` cookie + CSRF + `X-Context-Version` enforcement)
- **Counter Workspace (Screens 01–05, 08)**: Customer lookup & verification, allergies/conditions/medication history, live availability check, DOB verification, FEFO confirmation, frozen receipt, and request recovery
- **Inventory Workspace (Screen 06)**: Store-scoped physical vs usable stock and batch expiry table (Counter denied)
- **Reports Workspace (Screen 07)**: Manager/Admin completed prescription reconciliation with store-local date filters
- **Administrator Audit Workspace**: Bounded read-only audit trail review

## Run Locally

```powershell
$env:API_BASE_URL = "https://localhost:7100"
$env:NODE_TLS_REJECT_UNAUTHORIZED = "0"
npm install
npm run dev
```

Open `http://localhost:3000`.
