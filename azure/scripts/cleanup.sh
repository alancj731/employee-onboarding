#!/usr/bin/env bash
# Run this after recording.
#
#   ./cleanup.sh                  show what would be removed, change nothing
#   ./cleanup.sh --confirm        delete the demo accounts and the User.Create permission
#   ./cleanup.sh --confirm --azure    also delete the whole Azure resource group
source "$(dirname "$0")/common.sh"

confirm=no azure=no
for option in "$@"; do
  case "$option" in
    --confirm) confirm=yes ;;
    --azure) azure=yes ;;
    *) fail "unknown option $option" ;;
  esac
done

# Only accounts that carry the tag and sit on the onmicrosoft.com domain.
users="$(az rest --method get --url "$GRAPH/users" --headers "ConsistencyLevel=eventual" \
  --url-parameters "\$filter=employeeType eq '$DEMO_TAG'" "\$count=true" "\$select=id,userPrincipalName,employeeType" "\$top=100" \
  --query "value[?employeeType=='$DEMO_TAG' && ends_with(userPrincipalName, '.onmicrosoft.com')].[id, userPrincipalName]" --output tsv)"

app="" identity="" grants=""
if [[ "$(az group exists --name "$RESOURCE_GROUP")" == true ]]; then
  app="$(function_app)"
fi
if [[ -n "$app" ]]; then
  identity="$(az functionapp identity show --resource-group "$RESOURCE_GROUP" --name "$app" --query principalId --output tsv)"
  grants="$(az rest --method get --url "$GRAPH/servicePrincipals/$identity/appRoleAssignments" --query "value[].id" --output tsv)"
fi

say "Demo accounts:"
if [[ -n "$users" ]]; then cut -f2 <<<"$users" | sed 's/^/  /'; else echo "  none"; fi
say "Microsoft Graph permission: $([[ -n "$grants" ]] && echo "granted to $app" || echo "not granted")"
[[ $azure == no ]] || say "Azure resource group: $RESOURCE_GROUP"

if [[ $confirm == no ]]; then
  say "Nothing was changed. Add --confirm to remove these."
  exit 0
fi

# The permission goes first, so no new account can appear while this runs.
for grant in $grants; do
  az rest --method delete --url "$GRAPH/servicePrincipals/$identity/appRoleAssignments/$grant" --output none
  echo "Removed the permission"
done

while IFS=$'\t' read -r id name; do
  [[ -n "$id" ]] || continue
  az rest --method delete --url "$GRAPH/users/$id" --output none </dev/null
  echo "Deleted $name"
done <<<"$users"

if [[ $azure == yes && -n "$app" ]]; then
  read -r -p "Delete $RESOURCE_GROUP and everything in it? Type its name: " answer
  [[ "$answer" == "$RESOURCE_GROUP" ]] || fail "the resource group was kept."
  # AI services stay recoverable for 48 hours and block their names, so they are removed fully.
  services="$(az cognitiveservices account list --resource-group "$RESOURCE_GROUP" --query "[].[name, location]" --output tsv)"
  az group delete --name "$RESOURCE_GROUP" --yes
  while IFS=$'\t' read -r name location; do
    [[ -n "$name" ]] || continue
    az cognitiveservices account purge --name "$name" --resource-group "$RESOURCE_GROUP" --location "$location" </dev/null
  done <<<"$services"
  echo "Deleted $RESOURCE_GROUP"
fi

say "Done. Microsoft keeps deleted accounts for 30 days under Deleted users, then removes them."
