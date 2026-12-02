# System Architecture

## 1. Architecture Diagram

```mermaid
flowchart TB
    Dev["Developer / Repository\n(midhunpk40/azure-cloud-portfolio)"]
    GHA_SWA["GitHub Actions\nazure-static-web-apps-*.yml"]
    GHA_Func["GitHub Actions\nazure-functions-deploy.yml"]

    User["Public Visitor / Admin Browser"]

    subgraph SWA["Azure Static Web Apps (midhun-azure-portfolio)"]
        PublicPages["index.html, blog.html, resume.html\nprojects-live.js, blogs-live.js, analytics.js"]
        AdminPages["admin.html\nadmin-auth.js (MSAL), admin-dashboard.js"]
        SWAConfig["staticwebapp.config.json (CSP & Headers)"]
    end

    Entra["Microsoft Entra ID\n(consumers tenant)"]

    subgraph Func["Azure Functions v4 (portfolio-visitor-api-midhun, Node.js 24)"]
        PublicAPI["GET /api/portfolio-content/{collection}"]
        AdminMe["GET /api/portfolio-admin/me"]
        AdminCRUD["/api/portfolio-admin/content/{collection}/{id?}"]
        AnalyticsAPI["POST /api/track\nGET /api/stats"]
        ResumeAPI["GET /api/resume"]
        ContactAPI["POST /api/contact"]
    end

    subgraph Data["Azure Data, Security & Messaging Services"]
        BlobCMS["Azure Blob Storage (portfoliostoremidhun)\nContainer: portfolio-cms (Private)"]
        BlobAssets["Azure Blob Storage (portfoliostoremidhun)\nContainer: portfolio-assets (SAS)"]
        Cosmos["Azure Cosmos DB\n(portfolio-cosmos-midhun)"]
        KV["Azure Key Vault\n(kv-midhun-portfolio-01)"]
        ACS["Azure Communication Services\n(acs-midhun-portfolio / ecs-midhun-portfolio)"]
    end

    AppInsights["Application Insights & Azure Monitor\n(portfolio-visitor-api-midhun, portfolio-alerts)"]

    Dev -->|Push to main| GHA_SWA
    Dev -->|Push to main: backend/**| GHA_Func
    GHA_SWA -->|Build admin-build & upload /| SWA
    GHA_Func -->|Deploy backend package| Func

    User -->|HTTPS| PublicPages
    User -->|HTTPS| AdminPages
    AdminPages -->|OIDC + PKCE Login & Token| Entra
    AdminPages -->|Bearer JWT| AdminMe
    AdminPages -->|Bearer JWT CRUD| AdminCRUD
    PublicPages -->|GET published JSON| PublicAPI
    PublicPages -->|Visitor count| AnalyticsAPI
    PublicPages -->|Resume download| ResumeAPI
    PublicPages -->|Contact form| ContactAPI

    PublicAPI -->|Managed Identity| BlobCMS
    AdminCRUD -->|Managed Identity + ETag| BlobCMS
    ResumeAPI -->|SharedKey SAS| BlobAssets
    AnalyticsAPI -->|Managed Identity| Cosmos
    ContactAPI -->|EmailClient| ACS
    Func -.->|Secret References| KV
    Func -->|Telemetry & Exceptions| AppInsights
```

## 2. Core Data Flows

1. **Public Portfolio & Blog Loading:**
   - `config.js` resolves `CMS_API_BASE` (`http://localhost:7073` locally; `portfolio-visitor-api-midhun` in production).
   - `projects-live.js` and `blogs-live.js` fetch `/api/portfolio-content/projects` and `/api/portfolio-content/blogs`.
   - `publicContent.js` reads JSON blobs from `portfolio-cms`, filters strictly for `status === "published"`, and returns `Cache-Control: public, max-age=60`.
2. **Admin CMS Authentication & CRUD:**
   - `admin-auth.js` (`@azure/msal-browser`) signs in via `loginRedirect` against `https://login.microsoftonline.com/consumers` and acquires a delegated token for `api://29de6819-f290-42da-947c-feeb09ae3897/access_as_user`.
   - `backend/src/shared/auth.js` validates the JWT signature against Microsoft's JWKS endpoint, issuer, audience, `azp`, `oid`, `tid`, and `scp`.
   - `contentStore.js` enforces optimistic concurrency using Blob ETags (`ifNoneMatch: "*"` on create, `ifMatch: existing.etag` on update/delete) and `contentValidation.js` sanitizes blog HTML via `sanitize-html`.
3. **Visitor Analytics, Resume & Contact:**
   - `track.js` atomically increments Cosmos DB `/total` via patch operations; `stats.js` reads the counter.
   - `resume.js` generates a 5-minute HTTPS-only read SAS URL for `MIDHUN_P_K.pdf`.
   - `contact.js` sends contact emails via `@azure/communication-email`.
4. **CI/CD Pipelines:**
   - `azure-functions-deploy.yml` installs production dependencies in `backend/` and deploys to `portfolio-visitor-api-midhun`.
   - `azure-static-web-apps-agreeable-forest-0bbc72100.yml` builds `admin-build` bundles, removes non-public directories (`backend`, `admin-api`, `admin-build`, `infra`), and uploads `/` to `midhun-azure-portfolio`.
