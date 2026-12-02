targetScope = 'resourceGroup'

// Parameterized environment provisioning template.
// Use a separate test/staging resource group and unique names.
// Do not target the existing production resource group (azurefinalprojectRG) with colliding names.

@description('Short environment prefix for resource naming (e.g. dev, staging)')
@minLength(2)
@maxLength(10)
param envPrefix string

@description('Primary Azure region for backend resources')
param location string = 'centralindia'

@description('Azure region for Static Web App')
param swaLocation string = 'eastasia'

@description('Globally unique Storage Account name (3-24 lowercase alphanumeric)')
@minLength(3)
@maxLength(24)
param storageAccountName string

@description('Globally unique Key Vault name (3-24 chars)')
@minLength(3)
@maxLength(24)
param keyVaultName string

@description('Globally unique Cosmos DB account name')
param cosmosAccountName string

@description('Globally unique Function App name')
param functionAppName string

@description('Static Web App name')
param staticWebAppName string

@description('Optional alert notification email')
param alertEmail string = ''

@description('Resource tags applied to all provisioned resources')
param tags object = {
  Project: 'AzureCloudPortfolio'
  Environment: envPrefix
  ManagedBy: 'Bicep'
}

module storage './modules/storage.bicep' = {
  name: '${envPrefix}-storage'
  params: {
    storageAccountName: storageAccountName
    location: location
    tags: tags
  }
}

module monitoring './modules/monitoring.bicep' = {
  name: '${envPrefix}-monitoring'
  params: {
    workspaceName: '${envPrefix}-portfolio-law'
    appInsightsName: '${envPrefix}-portfolio-ai'
    actionGroupName: '${envPrefix}-portfolio-alerts'
    location: location
    alertEmail: alertEmail
    tags: tags
  }
}

module keyVault './modules/keyvault.bicep' = {
  name: '${envPrefix}-keyvault'
  params: {
    keyVaultName: keyVaultName
    location: location
    tags: tags
  }
}

module cosmos './modules/cosmos.bicep' = {
  name: '${envPrefix}-cosmos'
  params: {
    cosmosAccountName: cosmosAccountName
    location: location
    tags: tags
  }
}

module staticWebApp './modules/staticwebapp.bicep' = {
  name: '${envPrefix}-swa'
  params: {
    staticWebAppName: staticWebAppName
    location: swaLocation
    tags: tags
  }
}

module functionApp './modules/functionapp.bicep' = {
  name: '${envPrefix}-func'
  params: {
    appServicePlanName: '${envPrefix}-portfolio-plan'
    functionAppName: functionAppName
    location: location
    storageAccountName: storage.outputs.storageAccountName
    appInsightsConnectionString: monitoring.outputs.appInsightsConnectionString
    cosmosEndpoint: cosmos.outputs.cosmosEndpoint
    cosmosDatabase: cosmos.outputs.databaseName
    cosmosContainer: cosmos.outputs.containerName
    allowedOrigins: [
      'https://${staticWebApp.outputs.defaultHostname}'
    ]
    tags: tags
  }
}

output storageAccountName string = storage.outputs.storageAccountName
output keyVaultUri string = keyVault.outputs.keyVaultUri
output cosmosEndpoint string = cosmos.outputs.cosmosEndpoint
output functionAppHostname string = functionApp.outputs.defaultHostName
output staticWebAppHostname string = staticWebApp.outputs.defaultHostname
output appInsightsId string = monitoring.outputs.appInsightsId
