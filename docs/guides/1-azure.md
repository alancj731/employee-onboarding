# 1. Azure

You run a few commands in the browser. Nothing is installed on your computer.

## Set a spending alert

1. Open [portal.azure.com](https://portal.azure.com) and search for **Cost Management**.
2. Select **Budgets**, then **Add**.
3. Name it `onboarding-demo`, set the amount to `30` and keep it monthly. Select **Next**.
4. Add an alert at 50% of **Actual** cost, enter your email and select **Create**.

An alert only warns you. It doesn't stop the spending. This demo should cost a few dollars at most, because every service here is billed by use or free.

## Open Cloud Shell

1. In the portal's top bar, select the **Cloud Shell** icon (`>_`) and choose **Bash**.
2. If it asks about storage, choose **No storage account required**, pick your subscription and select **Apply**.
3. Sign in again inside the shell. The later steps need this:

   ```bash
   az login --use-device-code
   ```

   Open the page it shows, enter the code and choose your work account.
4. Get the project:

   ```bash
   git clone https://github.com/alancj731/employee-onboarding
   cd employee-onboarding/azure/scripts
   ```

Cloud Shell forgets files when it closes. If that happens, repeat steps 3 and 4.

## Deploy

```bash
./deploy.sh
```

Check the subscription and the `onmicrosoft.com` domain it shows, then type `y`. It takes about 10 minutes. Write down the **Function App address** at the end.

| If it says | Do this |
|---|---|
| `InsufficientQuota` | New and free subscriptions often have no allowance for the default model. Run `MODEL_NAME=gpt-4.1-mini MODEL_VERSION=2025-04-14 ./deploy.sh`. This model retires on April 14, 2027. |
| The model isn't offered in this region | Delete the resource group in the portal, then run `LOCATION=swedencentral ./deploy.sh` |
| The model is retired | Pick a current small model in the Azure portal, then run `MODEL_NAME=... MODEL_VERSION=... ./deploy.sh` |
| Only one free Document Intelligence is allowed, or F0 is refused | `DOCUMENT_INTELLIGENCE_SKU=S0 ./deploy.sh`. It costs about one cent a page. |
| `AuthorizationFailed` | Your account needs the **Owner** role on the subscription |

## Check

```bash
./check.sh
```

It sends Maria's sample letter and a sample job to the real services. You should see:

- `Result: read` and a table with Maria's details
- `Suggested Tasks: included`, then ten Standard Tasks and up to five Suggested ones

If you see an error in the first five minutes, wait and try again. New permissions take a while to spread. `Result: unreadable` or `Suggested Tasks: unavailable` means a service refused the call. To see why, open the Function App in the portal and select **Log stream**, then run the check again.

Try the harder letter as well. It has no email or location, so the result should be `partial`:

```bash
./check.sh ../../samples/offer-letters/daniel-okafor.pdf
```

**Capture:** the table with Maria's details, as `docs/images/azure-read-letter.png`, and the plan, as `docs/images/azure-draft-plan.png`. Crop out the address and your username.

## Allow the app to create accounts

```bash
./grant-graph-permission.sh
```

This gives the Function App one Microsoft Graph permission, `User.Create`. The app can add users but can't read, change or delete them. The cleanup in guide 6 takes it away again.

Next: [2. Dataverse](2-dataverse.md)
