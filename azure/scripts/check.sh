#!/usr/bin/env bash
# Sends the sample letter and a sample job to the deployed functions and prints
# the answers. It does not create an account.
source "$(dirname "$0")/common.sh"

app="$(function_app)"
[[ -n "$app" ]] || fail "no Function App found in $RESOURCE_GROUP. Run ./deploy.sh first."
host="$(function_host "$app")"
key="$(az functionapp keys list --resource-group "$RESOURCE_GROUP" --name "$app" --query functionKeys.default --output tsv --only-show-errors)"
[[ -n "$key" ]] || fail "Azure did not return a function key for $app."

call() {
  curl --silent --show-error --fail-with-body --max-time 120 "https://$host/api/$1" \
    --header @<(printf 'x-functions-key: %s' "$key") --header 'Content-Type: application/json' --data @-
}

letter="${1:-$REPO/samples/offer-letters/maria-lopez.pdf}"
say "Reading $(basename "$letter")"
printf '{"fileContent":"%s"}' "$(base64 < "$letter" | tr -d '\n')" | call read-letter | node "$SCRIPTS/show.mjs" letter

say "Drafting a plan for a Digital Merchandiser"
node "$SCRIPTS/show.mjs" plan-request | call draft-plan | node "$SCRIPTS/show.mjs" plan
