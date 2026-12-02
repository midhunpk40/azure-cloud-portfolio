# Azure Cloud & DevOps Portfolio Platform

A serverless cloud portfolio and CMS platform built on **Azure Static Web Apps**, **Azure Functions (Node.js v4)**, **Azure Cosmos DB**, **Azure Blob Storage**, **Azure Communication Services**, **Azure Key Vault**, **Application Insights**, and **Microsoft Entra ID**.

## Live Environment

| Component | Resource / URL |
|---|---|
| **Production Website** | `https://agreeable-forest-0bbc72100.5.azurestaticapps.net` |
| **Static Web App** | `midhun-azure-portfolio` |
| **Azure Function App** | `portfolio-visitor-api-midhun` (`https://portfolio-visitor-api-midhun-exend4hwerexe2cd.centralindia-01.azurewebsites.net`) |
| **Resource Group** | `azurefinalprojectRG` (Central India / East Asia SWA) |
| **Storage Account** | `portfoliostoremidhun` (`portfolio-cms` private CMS container, `portfolio-assets` resume container) |
| **Cosmos DB** | `portfolio-cosmos-midhun` |
| **Key Vault** | `kv-midhun-portfolio-01` |
| **Communication Services** | `acs-midhun-portfolio` / `ecs-midhun-portfolio` |
| **Application Insights** | `portfolio-visitor-api-midhun` |

## Architecture Overview

- **Public Frontend (`/`)**: Static HTML/CSS/JS (`index.html`, `blog.html`, `resume.html`, `projects-live.js`, `blogs-live.js`, `analytics.js`, `script.js`) served via Azure Static Web Apps.
- **Admin CMS (`admin.html`)**: Protected by **Microsoft Entra ID** (`@azure/msal-browser` SPA `151ddccf-d226-4f3b-8684-00420729eee3`) acquiring delegated tokens (`api://29de6819-f290-42da-947c-feeb09ae3897/access_as_user`) verified server-side by Azure Functions.
- **Backend (`backend/`)**: Node.js Azure Functions v4 HTTP triggers:
  - `GET /api/portfolio-content/{collection}` (`publicContent.js`) — Serves published projects and blog articles from Blob Storage.
  - `GET /api/portfolio-admin/me` (`adminMe.js`) — Verifies Entra JWT and administrator `oid`/`tid`/`azp`/`scp`.
  - `GET/POST/PUT/PATCH/DELETE /api/portfolio-admin/content/{collection}/{id?}` (`adminContent.js`) — Authenticated CMS CRUD with ETag concurrency control and HTML sanitization (`sanitize-html`).
  - `POST /api/track` & `GET /api/stats` (`track.js`, `stats.js`) — Atomic Cosmos DB visitor counter.
  - `GET /api/resume` (`resume.js`) — Generates a short-lived HTTPS read-only SAS URL for `MIDHUN_P_K.pdf`.
  - `POST /api/contact` (`contact.js`) — Sends contact form emails via Azure Communication Services.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full architecture diagram and data flows.

## Repository Structure

```text
.
├── .github/workflows/       # CI/CD for Static Web Apps and Azure Functions
├── admin-build/             # Admin SPA source (auth.js, admin-dashboard.js, dev-server.cjs)
├── backend/                 # Production Azure Functions v4 backend
├── docs/                    # Architecture, Security, Monitoring, Cost, and Final Report
├── infra/                   # Bicep inventory (main.bicep) and reusable modules (modules/)
├── reports/                 # Technical project PDF reports
├── admin.html / admin.css   # Admin CMS UI and styles
├── admin-auth.js            # Built MSAL authentication bundle (from admin-build/auth.js)
├── admin-dashboard.js       # Built CMS dashboard bundle (from admin-build/admin-dashboard.js)
├── config.js                # Environment-aware API_BASE and CMS_API_BASE configuration
├── index.html / blog.html / resume.html
├── projects-live.js / blogs-live.js / analytics.js / script.js
└── staticwebapp.config.json # SWA security headers and Content Security Policy
```

## Local Development

### Prerequisites
- Node.js 20+ (tested locally on Node `v24.21.0`)
- Azure Functions Core Tools v4 (`func`)
- Azure CLI (`az login`) for local `DefaultAzureCredential` access to `portfoliostoremidhun`

### 1. Start the Backend (`http://localhost:7073`)
Configure `backend/.env` and `backend/local.settings.json` (never commit either file):
```powershell
cd backend
npm ci
npm run check
func start --port 7073
```

### 2. Build & Start the Frontend (`http://localhost:8123`)
```powershell
cd admin-build
npm ci
npm test
npm run build
npm run dev
```
- Public site: `http://localhost:8123/`
- Admin CMS: `http://localhost:8123/admin.html`

## Configuration Reference

Required Azure Function App (`portfolio-visitor-api-midhun`) application settings (values stored in Azure / Key Vault, never in Git):

| Setting | Purpose |
|---|---|
| `ADMIN_ALLOWED_OID` | Authorized Microsoft Entra user Object ID |
| `ADMIN_ALLOWED_TID` | Microsoft Entra consumer tenant ID (`9188040d-6c67-4c5b-b112-36a304b66dad`) |
| `ADMIN_API_CLIENT_ID` | Entra API App Registration Client ID |
| `ADMIN_SPA_CLIENT_ID` | Entra SPA App Registration Client ID |
| `ALLOWED_ORIGINS` | Comma-separated allowed CORS origins for CMS endpoints |
| `CMS_STORAGE_ACCOUNT_NAME` | `portfoliostoremidhun` |
| `CMS_STORAGE_CONTAINER` | `portfolio-cms` |
| `COSMOS_AUTH_MODE`, `COSMOS_ENDPOINT`, `COSMOS_DATABASE`, `COSMOS_CONTAINER` | Cosmos DB analytics configuration |
| `ACS_CONNECTION_STRING`, `ACS_SENDER_ADDRESS`, `CONTACT_TO_EMAIL` | Azure Communication Services email settings |
| `PORTFOLIO_STORAGE_CONNECTION_STRING_V2` | Storage connection for resume SAS generation |
| `APPLICATIONINSIGHTS_CONNECTION_STRING` | Application Insights telemetry |

## Deployment Workflows

- **Backend ([.github/workflows/azure-functions-deploy.yml](.github/workflows/azure-functions-deploy.yml))**: Triggers on `push` to `main` (`backend/**`) or `workflow_dispatch`. Runs `npm ci --omit=dev` in `backend/` and deploys to `portfolio-visitor-api-midhun`.
- **Frontend ([.github/workflows/azure-static-web-apps-agreeable-forest-0bbc72100.yml](.github/workflows/azure-static-web-apps-agreeable-forest-0bbc72100.yml))**: Triggers on `push`/`pull_request` to `main`. Installs `admin-build` dependencies, runs `npm test` and `npm run build`, removes `backend/`, `admin-api/`, `admin-build/`, and `infra/` before uploading `/` to Azure Static Web Apps.

## Security, Monitoring & Cost Documentation

- **Security & RBAC:** [docs/SECURITY.md](docs/SECURITY.md)
- **Monitoring & Application Insights:** [docs/MONITORING.md](docs/MONITORING.md)
- **Cost & Tier Notes:** [docs/COST.md](docs/COST.md)
- **Infrastructure as Code:** [infra/README.md](infra/README.md)
- **Final Project Report & Submission Checklist:** [docs/FINAL_PROJECT_REPORT.md](docs/FINAL_PROJECT_REPORT.md)

## Troubleshooting

- **Admin dashboard shows empty list:** Ensure `admin-build` was built (`npm run build`) and hard-refresh (`Ctrl+Shift+R`) so the browser loads the latest `admin-dashboard.js`.
- **HTTP 401/403 on `/api/portfolio-admin/*`:** Verify the browser origin is in `ALLOWED_ORIGINS` / Azure Function App CORS, and that the signed-in Microsoft account matches `ADMIN_ALLOWED_OID` and `ADMIN_ALLOWED_TID`.
- **Blob Storage `AuthorizationPermissionMismatch`:** Confirm the Function App's System-Assigned Managed Identity holds `Storage Blob Data Contributor` on `portfoliostoremidhun/portfolio-cms`.
