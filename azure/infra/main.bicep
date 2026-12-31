// Everything the onboarding demo needs in Azure, in one resource group.
// No keys are stored: the Function App signs in to every service with its managed identity.

@description('Azure region. It must offer the chosen model and the Flex Consumption plan.')
param location string = resourceGroup().location

@description('The onmicrosoft.com domain that new accounts are created on, such as contoso.onmicrosoft.com.')
param accountDomain string

@description('Model that suggests tasks. Models retire, so check that this one is still offered.')
param modelName string = 'gpt-5.4-mini'
param modelVersion string = '2026-03-17'

@description('Thousands of tokens per minute. This is a speed limit, not a cost: only tokens used are billed.')
param modelCapacity int = 20

@description('F0 is free for 500 pages a month, with one F0 allowed per subscription. S0 is pay as you go.')
@allowed(['F0', 'S0'])
param documentIntelligenceSku string = 'F0'

var suffix = uniqueString(resourceGroup().id)
var packageContainer = 'app-package'
var tags = { project: 'employee-onboarding-demo' }

// ---------- Logs ----------

resource logs 'Microsoft.OperationalInsights/workspaces@2023-09-01' = {
  name: 'log-onboarding-${suffix}'
  location: location
  tags: tags
  properties: {
    sku: { name: 'PerGB2018' }
    retentionInDays: 30
    workspaceCapping: { dailyQuotaGb: 1 }
  }
}

resource insights 'Microsoft.Insights/components@2020-02-02' = {
  name: 'appi-onboarding-${suffix}'
  location: location
  tags: tags
  kind: 'web'
  properties: {
    Application_Type: 'web'
    WorkspaceResourceId: logs.id
  }
}

// ---------- Storage for the Function App ----------

resource storage 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: 'stonb${suffix}'
  location: location
  tags: tags
  kind: 'StorageV2'
  sku: { name: 'Standard_LRS' }
  properties: {
    allowBlobPublicAccess: false
    allowSharedKeyAccess: false
    minimumTlsVersion: 'TLS1_2'
    supportsHttpsTrafficOnly: true
  }

  resource blobs 'blobServices' = {
    name: 'default'
    resource packages 'containers' = {
      name: packageContainer
    }
  }
}

// ---------- AI services ----------

resource documents 'Microsoft.CognitiveServices/accounts@2024-10-01' = {
  name: 'di-onboarding-${suffix}'
  location: location
  tags: tags
  kind: 'FormRecognizer'
  sku: { name: documentIntelligenceSku }
  properties: {
    // Signing in with an identity needs a name of its own in the address.
    customSubDomainName: 'di-onboarding-${suffix}'
    disableLocalAuth: true
    publicNetworkAccess: 'Enabled'
  }
}

resource openai 'Microsoft.CognitiveServices/accounts@2024-10-01' = {
  name: 'oai-onboarding-${suffix}'
  location: location
  tags: tags
  kind: 'OpenAI'
  sku: { name: 'S0' }
  properties: {
    customSubDomainName: 'oai-onboarding-${suffix}'
    disableLocalAuth: true
    publicNetworkAccess: 'Enabled'
  }

  resource model 'deployments' = {
    name: 'plan-model'
    sku: { name: 'GlobalStandard', capacity: modelCapacity }
    properties: {
      model: { format: 'OpenAI', name: modelName, version: modelVersion }
    }
  }
}

// ---------- Function App ----------

resource plan 'Microsoft.Web/serverfarms@2024-04-01' = {
  name: 'plan-onboarding-${suffix}'
  location: location
  tags: tags
  kind: 'functionapp'
  sku: { name: 'FC1', tier: 'FlexConsumption' }
  properties: { reserved: true }
}

resource functionApp 'Microsoft.Web/sites@2024-04-01' = {
  name: 'func-onboarding-${suffix}'
  location: location
  tags: tags
  kind: 'functionapp,linux'
  identity: { type: 'SystemAssigned' }
  properties: {
    serverFarmId: plan.id
    httpsOnly: true
    functionAppConfig: {
      deployment: {
        storage: {
          type: 'blobContainer'
          value: '${storage.properties.primaryEndpoints.blob}${packageContainer}'
          authentication: { type: 'SystemAssignedIdentity' }
        }
      }
      scaleAndConcurrency: { maximumInstanceCount: 40, instanceMemoryMB: 2048 }
      runtime: { name: 'node', version: '24' }
    }
  }

  resource settings 'config' = {
    name: 'appsettings'
    properties: {
      AzureWebJobsStorage__accountName: storage.name
      AzureWebJobsStorage__credential: 'managedidentity'
      APPLICATIONINSIGHTS_CONNECTION_STRING: insights.properties.ConnectionString
      DOCUMENT_INTELLIGENCE_ENDPOINT: documents.properties.endpoint
      OPENAI_ENDPOINT: 'https://${openai.name}.openai.azure.com'
      OPENAI_DEPLOYMENT: openai::model.name
      // The gpt-4 family refuses the reasoning setting that newer models use.
      OPENAI_MODEL_REASONS: startsWith(modelName, 'gpt-4') ? 'false' : 'true'
      ACCOUNT_DOMAIN: accountDomain
    }
  }
}

// ---------- What the Function App may use ----------

var roles = {
  storageBlobDataOwner: 'b7e6dc6d-f1e8-4753-8033-0f276bb0955b'
  cognitiveServicesUser: 'a97b65f3-24c7-4388-baec-2e87135dc908'
  openAIUser: '5e0bd9bd-7b93-4f28-af87-19fc36ad61bd'
}

resource storageAccess 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(storage.id, functionApp.id, roles.storageBlobDataOwner)
  scope: storage
  properties: {
    principalId: functionApp.identity.principalId
    principalType: 'ServicePrincipal'
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', roles.storageBlobDataOwner)
  }
}

resource documentsAccess 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(documents.id, functionApp.id, roles.cognitiveServicesUser)
  scope: documents
  properties: {
    principalId: functionApp.identity.principalId
    principalType: 'ServicePrincipal'
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', roles.cognitiveServicesUser)
  }
}

resource openaiAccess 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(openai.id, functionApp.id, roles.openAIUser)
  scope: openai
  properties: {
    principalId: functionApp.identity.principalId
    principalType: 'ServicePrincipal'
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', roles.openAIUser)
  }
}

output functionAppName string = functionApp.name
output functionAppHost string = functionApp.properties.defaultHostName
output documentIntelligenceName string = documents.name
output openAIName string = openai.name
