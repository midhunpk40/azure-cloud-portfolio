@description('Globally unique Key Vault name')
@minLength(3)
@maxLength(24)
param keyVaultName string

@description('Azure region')
param location string = 'centralindia'

@description('Resource tags')
param tags object = {
  Project: 'AzureCloudPortfolio'
  ManagedBy: 'Bicep'
}

resource keyVault 'Microsoft.KeyVault/vaults@2023-07-01' = {
  name: keyVaultName
  location: location
  tags: tags
  properties: {
    tenantId: subscription().tenantId
    sku: {
      family: 'A'
      name: 'standard'
    }
    enableRbacAuthorization: true
    enableSoftDelete: true
    softDeleteRetentionInDays: 90
    publicNetworkAccess: 'Enabled'
  }
}

output keyVaultId string = keyVault.id
output keyVaultName string = keyVault.name
output keyVaultUri string = keyVault.properties.vaultUri
