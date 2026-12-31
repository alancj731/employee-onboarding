#!/usr/bin/env bash
# Lets the Function App create users in Microsoft Entra ID. Run it as an admin.
#
# It gives one permission, User.Create. The app still can't read, change or
# delete users, or give anyone a role. cleanup.sh takes the permission away.
source "$(dirname "$0")/common.sh"

app="$(function_app)"
[[ -n "$app" ]] || fail "no Function App found in $RESOURCE_GROUP. Run ./deploy.sh first."
identity="$(az functionapp identity show --resource-group "$RESOURCE_GROUP" --name "$app" --query principalId --output tsv)"

# Microsoft Graph has the same app ID in every organization.
graph_filter="appId eq '00000003-0000-0000-c000-000000000000'"
graph_id="$(az rest --method get --url "$GRAPH/servicePrincipals" --url-parameters "\$filter=$graph_filter" --query "value[0].id" --output tsv)"
role_id="$(az rest --method get --url "$GRAPH/servicePrincipals/$graph_id" --query "appRoles[?value=='User.Create'].id | [0]" --output tsv)"
[[ -n "$role_id" ]] || fail "Microsoft Graph did not list the User.Create permission."

existing="$(az rest --method get --url "$GRAPH/servicePrincipals/$identity/appRoleAssignments" --query "value[?appRoleId=='$role_id'].id | [0]" --output tsv)"
if [[ -n "$existing" ]]; then
  say "$app already has User.Create. Nothing was changed."
  exit 0
fi

say "$app will be allowed to create users in your organization."
read -r -p "Grant User.Create? (y/n) " answer
[[ "$answer" == y ]] || fail "nothing was changed."

az rest --method post --url "$GRAPH/servicePrincipals/$identity/appRoleAssignments" \
  --headers "Content-Type=application/json" --output none \
  --body "{\"principalId\":\"$identity\",\"resourceId\":\"$graph_id\",\"appRoleId\":\"$role_id\"}"

# The app keeps its sign-in token for hours, so restart it to pick up the change.
az functionapp restart --resource-group "$RESOURCE_GROUP" --name "$app" --output none
say "Granted. It can take a few minutes to work."
