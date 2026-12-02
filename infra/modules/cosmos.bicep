@description('Globally unique Cosmos DB account name')
param cosmosAccountName string

@description('Cosmos DB SQL database name')
param databaseName string = 'portfolio'

@description('Cosmos DB SQL container name')
param containerName string = 'visitors'

@description('Azure region')
param location string = 'centralindia'

@description('Resource tags')
param tags object = {
  Project: 'AzureCloudPortfolio'
  ManagedBy: 'Bicep'
}

resource cosmosAccount 'Microsoft.DocumentDB/databaseAccounts@2024-05-15' = {
  name: cosmosAccountName
  location: location
  kind: 'GlobalDocumentDB'
  tags: tags
  properties: {
    databaseAccountOfferType: 'Standard'
    capabilities: [
      {
        name: 'EnableServerless'
      }
    ]
    locations: [
      {
        locationName: location
        failoverPriority: 0
        isZoneRedundant: false
      }
    ]
    minimalTlsVersion: 'Tls12'
  }
}

resource sqlDatabase 'Microsoft.DocumentDB/databaseAccounts/sqlDatabases@2024-05-15' = {
  parent: cosmosAccount
  name: databaseName
  properties: {
    resource: {
      id: databaseName
    }
  }
}

resource sqlContainer 'Microsoft.DocumentDB/databaseAccounts/sqlDatabases/containers@2024-05-15' = {
  parent: sqlDatabase
  name: containerName
  properties: {
    resource: {
      id: containerName
      partitionKey: {
        paths: [
          '/pageId'
        ]
        kind: 'Hash'
      }
    }
  }
}

output cosmosAccountId string = cosmosAccount.id
output cosmosEndpoint string = cosmosAccount.properties.documentEndpoint
output databaseName string = sqlDatabase.name
output containerName string = sqlContainer.name
