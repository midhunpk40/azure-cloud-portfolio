# Security & RBAC Documentation

## 1. Identity & Access Management (Microsoft Entra ID)

- **Admin SPA Registration:** `Azure Portfolio Admin` (`151ddccf-d226-4f3b-8684-00420729eee3`), MSAL Browser v5 (`sessionStorage` cache, PKCE authorization code flow, `piiLoggingEnabled: false`).
- **Admin API Registration:** `Azure Portfolio Admin API` (`29de6819-f290-42da-947c-feeb09ae3897`), delegated scope `access_as_user`.
- **Server-Side JWT Verification (`backend/src/shared/auth.js`):**
  - Verifies `RS256` signature using `jose` (`createRemoteJWKSet`) against `https://login.microsoftonline.com/consumers/discovery/v2.0/keys`.
  - Enforces `issuer` (`https://login.microsoftonline.com/9188040d-6c67-4c5b-b112-36a304b66dad/v2.0`), `audience` (`ADMIN_API_CLIENT_ID`), `ver === "2.0"`, `tid === ADMIN_ALLOWED_TID`, `oid === ADMIN_ALLOWED_OID`, `azp === ADMIN_SPA_CLIENT_ID`, and `scp` containing `access_as_user`.
  - Returns HTTP `401` for missing/invalid/expired tokens and HTTP `403` for unauthorized accounts; bearer tokens are never logged.

## 2. Managed Identities & Azure RBAC

| Service | Principal | Role / Auth Mode | Scope |
|---|---|---|---|
| **Azure Functions → Blob CMS** | `portfolio-visitor-api-midhun` System-Assigned MI (`d9e0445f-4b9a-425e-b84d-39884ba48d32`) | `Storage Blob Data Contributor` | `portfoliostoremidhun/blobServices/default/containers/portfolio-cms` |
| **Azure Functions → Cosmos DB** | `portfolio-visitor-api-midhun` System-Assigned MI | `COSMOS_AUTH_MODE=managed` (`DefaultAzureCredential`) | `portfolio-cosmos-midhun` |
| **Azure Functions → Resume Blob** | Connection string (`PORTFOLIO_STORAGE_CONNECTION_STRING_V2`) | Generates 5-minute read-only `https` SAS | `portfolio-assets/MIDHUN_P_K.pdf` |

## 3. Key Vault & Secret Management

- **Key Vault:** `kv-midhun-portfolio-01` stores sensitive configuration outside source control.
- **Local Secrets:** `backend/.env`, `backend/local.settings.json`, and `admin-api/.env` are excluded from Git (`.gitignore`) and Azure Functions deployment packages (`backend/.funcignore`).
- **CI/CD Secrets:** GitHub Actions uses `AZURE_FUNCTIONAPP_PUBLISH_PROFILE` and `AZURE_STATIC_WEB_APPS_API_TOKEN_AGREEABLE_FOREST_0BBC72100`.

## 4. Transport, CORS & Content Security Policy

- **HTTPS & TLS:** Storage accounts enforce `supportsHttpsTrafficOnly: true` and `minimumTlsVersion: 'TLS1_2'`; Function App enforces `httpsOnly: true` and `minTlsVersion: '1.2'`.
- **CORS:**
  - `adminHttp.js` and `publicContent.js` validate `Origin` against `ALLOWED_ORIGINS` (defaulting to `http://localhost:8123` and the two Static Web Apps hostnames, extendable via `process.env.ALLOWED_ORIGINS`), returning `403` on disallowed admin origins.
  - Azure Function App CORS is also configured at the platform level.
- **Content Security Policy (`staticwebapp.config.json`):**
  - `default-src 'self'`
  - `script-src 'self' https://unpkg.com`
  - `frame-src 'self' https://login.microsoftonline.com`
  - `connect-src 'self' https://*.azurewebsites.net https://login.microsoftonline.com` (local `dev-server.cjs` permits `http://localhost:7073` in-memory only)
  - `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`.
- **Input Validation & Sanitization:** `contentValidation.js` enforces strict ID regexes (`^[a-z0-9]+(?:-[a-z0-9]+)*$`), HTTPS-only external URLs (or `reports/*.pdf`), field length limits, and HTML sanitization (`sanitize-html`) on blog content.
