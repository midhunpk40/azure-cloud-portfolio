# Azure Infrastructure as Code

This folder contains Bicep templates and compiled ARM templates for the Azure cloud portfolio project.

## 1. Infrastructure templates

### `main.bicep` — Existing Resource Inventory

This template references existing Azure resources using the `existing` keyword.

It currently documents 13 existing Azure resources, including:

- Azure Static Web Apps
- Azure Functions and App Service Plan
- Azure Cosmos DB
- Azure Storage Account
- Azure Key Vault
- Application Insights
- Azure Communication Services
- Azure Email Communication Services
- Azure Monitor Action Groups and Metric Alerts

**Important:** This is an inventory/reference template. It does not provision or recreate these resources.

### `storage.bicep` — Storage Account Provisioning

This template defines a provisionable Azure Storage Account.

**Resource configuration:**

| Setting | Configuration |
|---|---|
| Resource type | `Microsoft.Storage/storageAccounts` |
| API version | `2023-05-01` |
| Kind | `StorageV2` |
| Default SKU | `Standard_LRS` |
| Default location | `Central India` |
| HTTPS-only traffic | Enabled |
| Minimum TLS version | `TLS1_2` |

**Configurable parameters:**

| Parameter | Description | Default |
|---|---|---|
| `storageAccountName` | Globally unique account name | Required |
| `location` | Azure deployment region | `centralindia` |
| `storageSku` | Storage redundancy SKU | `Standard_LRS` |
| `tags` | Resource metadata | Project tags |

Supported SKU values:

- `Standard_LRS`
- `Standard_GRS`
- `Standard_ZRS`
- `Standard_RAGRS`
- `Standard_RAGZRS`

Default resource tags:

- `Project`: `AzureCloudPortfolio`
- `Environment`: `Shared`
- `ManagedBy`: `Bicep`

**Template outputs:**

- `storageAccountId`
- `storageAccountName`
- `storageAccountLocation`

**Important:** Deploying this template with a new account name can create a new billable Azure resource.

## 2. Compiled ARM templates

- `main.json` is generated from `main.bicep`.
- `storage.json` is generated from `storage.bicep`.

Generate the templates using:

```powershell
az bicep build --file infra/main.bicep
az bicep build --file infra/storage.bicep
```

The generated JSON files should remain synchronized with their corresponding Bicep source files.

## 3. Validation

### Local compilation

```powershell
az bicep build --file infra/main.bicep
az bicep build --file infra/storage.bicep
```

Local compilation checks Bicep syntax and generates ARM JSON. It does not deploy resources.

### Azure Resource Manager validation

For the existing-resource inventory template:

```powershell
az deployment group validate --resource-group azurefinalprojectRG --template-file infra/main.bicep
```

### What-If preview

```powershell
az deployment group what-if --resource-group azurefinalprojectRG --template-file infra/main.bicep
```

For the storage template, use a separate test resource group and a unique storage account name before attempting provisioning.

## 4. Deployment safety

- The existing production resource group is `azurefinalprojectRG`.
- `main.bicep` is intended for resource inventory and reference purposes.
- `storage.bicep` is a provisioning template and must be reviewed before deployment.
- Never assume that successful compilation means a template is safe to deploy.
- Always inspect Azure validation and What-If results before deployment.
- Do not deploy test resources into the production resource group.
- Avoid recreating or modifying existing production resources unintentionally.
- Consider resource costs, naming constraints, permissions, and dependencies before provisioning.

No Azure resources are deployed by local Bicep compilation.

## 5. Current implementation status

| Area | Status |
|---|---|
| Existing Azure resource references | Implemented |
| Storage account provisioning template | Implemented |
| Configurable storage parameters | Implemented |
| Reusable resource tags | Implemented |
| HTTPS and TLS security configuration | Implemented |
| Bicep compilation | Successful |
| Compiled ARM templates | Generated |
| Complete infrastructure provisioning | Not yet implemented |
| Full-stack modular Bicep architecture | Future improvement |

## 6. Future improvements

Planned improvements include:

- Reusable Bicep modules.
- Parameterized resource configuration.
- Consistent project resource tags.
- Explicit managed identity and RBAC definitions.
- Diagnostic settings and monitoring configuration.
- Safe test-environment provisioning.
- Expanded infrastructure validation and documentation.

These improvements will be developed and validated separately before any production deployment.