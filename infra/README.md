# Azure Infrastructure as Code

This folder contains Bicep templates, reusable modules, and compiled ARM templates for the Azure Cloud Portfolio project.

## 1. Inventory vs. Provisioning Templates

### `main.bicep` — Existing Production Resource Inventory
- References the **13 existing production resources** in `azurefinalprojectRG` using the `existing` keyword:
  - `portfolio-cosmos-midhun` (Cosmos DB)
  - `portfolio-visitor-api-midhun` (Function App & Application Insights)
  - `ASP-azurefinalprojectRG-a264` (App Service Plan)
  - `portfoliostoremidhun` (Storage Account)
  - `midhun-azure-portfolio` (Static Web App)
  - `kv-midhun-portfolio-01` (Key Vault)
  - `acs-midhun-portfolio` & `ecs-midhun-portfolio` (Communication & Email Services)
  - `Application Insights Smart Detection`, `portfolio-alerts`, `portfolio-exception-alert` (Action Groups & Metric Alerts)
- **Safe by design:** Does not create, modify, or recreate production resources.

### `provision.bicep` & `modules/*.bicep` — Reusable Environment Provisioning
Parameterized modules for provisioning a **separate test or staging environment** without colliding with production:

| File | Purpose |
|---|---|
| `modules/storage.bicep` | StorageV2 (`Standard_LRS`, HTTPS-only, TLS 1.2, private `portfolio-cms` & `portfolio-assets` containers) |
| `modules/cosmos.bicep` | Serverless Cosmos DB account, SQL database (`portfolio`), and container (`visitors`, partition key `/pageId`) |
| `modules/keyvault.bicep` | RBAC-enabled Key Vault with soft delete enabled |
| `modules/monitoring.bicep` | Log Analytics workspace, Application Insights (`web`), and Action Group |
| `modules/staticwebapp.bicep` | Azure Static Web App (`Free` or `Standard`) |
| `modules/functionapp.bicep` | Consumption Plan + Function App (`SystemAssigned` MI, HTTPS-only, TLS 1.2, Node 24) + `Storage Blob Data Contributor` RBAC assignment |
| `provision.bicep` | Composes all modules above using `envPrefix` and explicit unique resource names |

### `storage.bicep` — Standalone Storage Account Template
Standalone parameterized Storage Account template (`Standard_LRS`, `centralindia`, HTTPS-only, TLS 1.2).

## 2. Local Validation & Compilation

```powershell
az bicep build --file infra/main.bicep
az bicep build --file infra/storage.bicep
az bicep build --file infra/provision.bicep
```

> **Safety Rule:** Do not run `az deployment group create` against `azurefinalprojectRG` with `provision.bicep` or `storage.bicep`. Always use a separate test resource group and unique resource names.
