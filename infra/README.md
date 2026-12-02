# Azure Infrastructure as Code

This directory contains Bicep templates, reusable modules, and compiled ARM templates for the Azure Cloud Portfolio project.

## 1. Template Overview

| Template | Purpose | Scope / Safety |
|---|---|---|
| `main.bicep` (`main.json`) | Existing production resource inventory | Read-only `existing` references in `azurefinalprojectRG`; does not provision or modify resources |
| `provision.bicep` (`provision.json`) | Modular test/staging environment provisioning | Provisions a **subset** of services in a separate non-production resource group; does not reproduce the complete production environment |
| `storage.bicep` (`storage.json`) | Standalone Storage Account provisioning | Provisions a single StorageV2 account (`Standard_LRS`, HTTPS-only, TLS 1.2) |

## 2. Existing Production Inventory (`main.bicep`)

`main.bicep` documents the **13 existing production resources** in `azurefinalprojectRG` using the Bicep `existing` keyword:

- `portfolio-cosmos-midhun` — Azure Cosmos DB account
- `portfolio-visitor-api-midhun` — Azure Functions app and Application Insights component
- `ASP-azurefinalprojectRG-a264` — App Service Plan
- `portfoliostoremidhun` — Azure Storage Account
- `midhun-azure-portfolio` — Azure Static Web App
- `kv-midhun-portfolio-01` — Azure Key Vault
- `acs-midhun-portfolio` — Azure Communication Services
- `ecs-midhun-portfolio` — Azure Email Communication Services
- `Application Insights Smart Detection` — Action Group
- `portfolio-alerts` — Action Group and Failed Requests Metric Alert
- `portfolio-exception-alert` — Exceptions Metric Alert

`main.bicep` outputs `resourceInventory` and cannot create or alter these production resources.

## 3. Test / Staging Provisioning (`provision.bicep` & `modules/*.bicep`)

`provision.bicep` composes six reusable modules for deploying an isolated test or staging environment into a **separate resource group** with unique resource names:

| Module | Resources Defined | Key Security / Runtime Settings |
|---|---|---|
| `modules/storage.bicep` | StorageV2 account, default blob service, private containers (`portfolio-cms`, `portfolio-assets`) | `supportsHttpsTrafficOnly: true`, `minimumTlsVersion: 'TLS1_2'`, `allowBlobPublicAccess: false` |
| `modules/cosmos.bicep` | Serverless Cosmos DB (`GlobalDocumentDB`), SQL database (`portfolio`), container (`visitors`, `/pageId`) | `minimalTlsVersion: 'Tls12'` |
| `modules/keyvault.bicep` | Azure Key Vault (`standard` SKU) | `enableRbacAuthorization: true`, `enableSoftDelete: true` (90 days) |
| `modules/monitoring.bicep` | Log Analytics workspace (`PerGB2018`, 30-day retention), Application Insights (`web`), Action Group | Links Application Insights to Log Analytics |
| `modules/staticwebapp.bicep` | Azure Static Web App (`Free` or `Standard`) | `stagingEnvironmentPolicy: 'Enabled'` |
| `modules/functionapp.bicep` | Consumption Plan (`Y1`), Windows Function App (`SystemAssigned` MI), `Storage Blob Data Contributor` RBAC assignment | `httpsOnly: true`, `minTlsVersion: '1.2'`, `ftpsState: 'Disabled'`, Node 24 (`~24`), Functions `~4` |

> **Scope Limitation:** `provision.bicep` does not reproduce the complete production environment. For example, Azure Communication Services (`acs-midhun-portfolio` / `ecs-midhun-portfolio`), Microsoft Entra ID app registrations, production metric alert rules, `AzureWebJobsStorage`, and Key Vault secrets/references must be configured separately.

## 4. Standalone Storage Template (`storage.bicep`)

`storage.bicep` is a standalone, parameterized template for provisioning a single `Microsoft.Storage/storageAccounts@2023-05-01` (`StorageV2`) resource in `centralindia` (default) with `Standard_LRS` (supports `Standard_LRS`, `Standard_GRS`, `Standard_ZRS`, `Standard_RAGRS`, `Standard_RAGZRS`), `supportsHttpsTrafficOnly: true`, and `minimumTlsVersion: 'TLS1_2'`.

## 5. Validation Commands

### Local Bicep Compilation (No Azure Changes)

```powershell
az bicep build --file infra/main.bicep
az bicep build --file infra/storage.bicep
az bicep build --file infra/provision.bicep
```

### Read-Only ARM Validation & What-If

For the existing production inventory (`main.bicep`):

```powershell
az deployment group validate --resource-group azurefinalprojectRG --template-file infra/main.bicep
az deployment group what-if --resource-group azurefinalprojectRG --template-file infra/main.bicep
```

## 6. Deployment Safety

- **Production resource group:** `azurefinalprojectRG` is managed outside `provision.bicep`. Do not run `az deployment group create` against `azurefinalprojectRG` using `provision.bicep` or `storage.bicep`.
- **Test/staging isolation:** Always deploy `provision.bicep` or `storage.bicep` into a dedicated test resource group with globally unique resource names.
- **Pre-deployment review:** Always inspect `az deployment group validate` and `az deployment group what-if` output before executing any deployment, and review billing/tier implications before provisioning new resources.
