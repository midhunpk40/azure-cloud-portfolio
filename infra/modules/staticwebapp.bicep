@description('Static Web App name')
param staticWebAppName string

@description('Azure region for the Static Web App')
param location string = 'eastasia'

@description('Static Web App SKU')
@allowed([
  'Free'
  'Standard'
])
param skuName string = 'Free'

@description('Resource tags')
param tags object = {
  Project: 'AzureCloudPortfolio'
  ManagedBy: 'Bicep'
}

resource staticWebApp 'Microsoft.Web/staticSites@2022-09-01' = {
  name: staticWebAppName
  location: location
  tags: tags
  sku: {
    name: skuName
    tier: skuName
  }
  properties: {
    stagingEnvironmentPolicy: 'Enabled'
    allowConfigFileUpdates: true
  }
}

output staticWebAppId string = staticWebApp.id
output staticWebAppName string = staticWebApp.name
output defaultHostname string = staticWebApp.properties.defaultHostname
