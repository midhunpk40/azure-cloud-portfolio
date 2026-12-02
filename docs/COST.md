# Cost & Resource Tier Documentation

> **Important:** Current billing amounts, subscription budgets, and free-tier eligibility are **not evidenced in repository files** and **require confirmation** in the Azure Portal (**Cost Management + Billing**) before making financial commitments.

## 1. Deployed Resource Inventory (`azurefinalprojectRG`)

| Resource | Name | Billing / Tier Notes |
|---|---|---|
| **Static Web App** | `midhun-azure-portfolio` | Tier (Free vs Standard) requires confirmation in Azure Portal. |
| **App Service Plan & Function App** | `ASP-azurefinalprojectRG-a264` / `portfolio-visitor-api-midhun` | Plan SKU/tier and execution consumption require confirmation in Azure Portal. |
| **Cosmos DB** | `portfolio-cosmos-midhun` | Capacity mode (Serverless vs Provisioned RU/s) requires confirmation in Azure Portal. |
| **Storage Account** | `portfoliostoremidhun` | Redundancy SKU (`Standard_LRS` in `storage.bicep` default) and stored volume require confirmation in Azure Portal. |
| **Key Vault** | `kv-midhun-portfolio-01` | Standard tier operation charges; exact usage requires confirmation in Azure Portal. |
| **Communication Services** | `acs-midhun-portfolio` / `ecs-midhun-portfolio` | Pay-per-email-sent; exact volume requires confirmation in Azure Portal. |
| **Application Insights & Alerts** | `portfolio-visitor-api-midhun`, `portfolio-alerts`, `portfolio-exception-alert` | Log ingestion/retention and metric alert rule charges require confirmation in Azure Portal. |

## 2. Cost-Control Practices Applied

- **Bicep safety:** `infra/main.bicep` uses `existing` references only so it cannot provision duplicate billable resources. `infra/provision.bicep` and `infra/storage.bicep` are strictly for separate test environments and require explicit unique names.
- **Caching:** `publicContent.js` sets `Cache-Control: public, max-age=60` to reduce redundant Blob Storage reads.
- **Session deduplication:** `analytics.js` uses `sessionStorage` (`pf-tracked`) so visitor tracking writes to Cosmos DB once per browser session rather than on every page refresh.
- **Telemetry sampling:** `backend/host.json` enables Application Insights sampling (`isEnabled: true`) to control ingestion volume.

## 3. Items Requiring Confirmation

- [ ] Verify current monthly spend and forecast in **Azure Cost Management**.
- [ ] Confirm whether a **Budget Alert** is configured on subscription `Azure subscription 1`.
- [ ] Confirm actual SKUs/tiers for `ASP-azurefinalprojectRG-a264`, `midhun-azure-portfolio`, and `portfolio-cosmos-midhun`.
