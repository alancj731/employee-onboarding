#!/usr/bin/env bash
# Creates or updates the Azure part of the demo. Safe to run again.
#
#   ./deploy.sh                      deploy to eastus2
#   LOCATION=swedencentral ./deploy.sh
#
# Optional settings: RESOURCE_GROUP, LOCATION, ACCOUNT_DOMAIN,
# MODEL_NAME with MODEL_VERSION, DOCUMENT_INTELLIGENCE_SKU (F0 or S0)
source "$(dirname "$0")/common.sh"

LOCATION="${LOCATION:-eastus2}"

if [[ -z "${ACCOUNT_DOMAIN:-}" ]]; then
  ACCOUNT_DOMAIN="$(az rest --method get --url "$GRAPH/organization" --query "value[0].verifiedDomains[?isInitial].name | [0]" --output tsv)"
fi
[[ "$ACCOUNT_DOMAIN" =~ ^[A-Za-z0-9-]+\.onmicrosoft\.com$ ]] || fail "'$ACCOUNT_DOMAIN' is not an onmicrosoft.com domain. Set ACCOUNT_DOMAIN yourself."

say "Subscription:   $(az account show --query name --output tsv)
Resource group: $RESOURCE_GROUP ($LOCATION)
New accounts:   @$ACCOUNT_DOMAIN"
read -r -p "Deploy here? (y/n) " answer
[[ "$answer" == y ]] || fail "nothing was changed."

say "1 of 4: turning on the Azure services this needs"
for provider in Microsoft.Web Microsoft.Storage Microsoft.CognitiveServices Microsoft.OperationalInsights Microsoft.Insights; do
  az provider register --namespace "$provider" --wait --output none
done

say "2 of 4: creating the resources (about 3 minutes)"
az group create --name "$RESOURCE_GROUP" --location "$LOCATION" --tags project=employee-onboarding-demo --output none
parameters=(accountDomain="$ACCOUNT_DOMAIN")
if [[ -n "${MODEL_NAME:-}" ]]; then
  parameters+=(modelName="$MODEL_NAME" modelVersion="${MODEL_VERSION:?set MODEL_VERSION together with MODEL_NAME}")
fi
[[ -z "${DOCUMENT_INTELLIGENCE_SKU:-}" ]] || parameters+=(documentIntelligenceSku="$DOCUMENT_INTELLIGENCE_SKU")
az deployment group create --resource-group "$RESOURCE_GROUP" --name onboarding \
  --template-file "$REPO/azure/infra/main.bicep" --parameters "${parameters[@]}" --output none

say "3 of 4: building the functions"
cd "$REPO/azure/functions"
npm ci --no-audit --no-fund --silent
npm run build --silent
mkdir -p .generated
rm -f .generated/functions.zip
zip -q .generated/functions.zip host.json package.json dist/index.js

say "4 of 4: uploading the functions"
app="$(function_app)"
az functionapp deployment source config-zip --resource-group "$RESOURCE_GROUP" --name "$app" --src .generated/functions.zip --output none

say "Done.
Function App address: $(function_host "$app")

Next: ./check.sh, then ./grant-graph-permission.sh"
