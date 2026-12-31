# shellcheck shell=bash disable=SC2034
# Shared by the other scripts. Not meant to be run on its own.
set -euo pipefail

RESOURCE_GROUP="${RESOURCE_GROUP:-rg-onboarding-demo}"
GRAPH="https://graph.microsoft.com/v1.0"
# Must match DEMO_TAG in azure/functions/src/lib/account.ts.
DEMO_TAG="Onboarding demo"
SCRIPTS="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "$SCRIPTS/../.." && pwd)"

say() { printf '\n%s\n' "$*"; }
fail() { printf 'Stopped: %s\n' "$*" >&2; exit 1; }

command -v az >/dev/null || fail "the Azure CLI is missing. Azure Cloud Shell (shell.azure.com) has it."
az account show --output none 2>/dev/null || fail "you are not signed in. Run: az login --use-device-code"

function_app() {
  az functionapp list --resource-group "$RESOURCE_GROUP" --query "[?starts_with(name, 'func-onboarding-')].name | [0]" --output tsv
}

# On the Flex Consumption plan the Azure CLI puts the address under "properties".
function_host() {
  local host
  host="$(az functionapp show --resource-group "$RESOURCE_GROUP" --name "$1" --query "defaultHostName || properties.defaultHostName" --output tsv)"
  [[ -n "$host" ]] || fail "Azure did not return an address for $1."
  echo "$host"
}
