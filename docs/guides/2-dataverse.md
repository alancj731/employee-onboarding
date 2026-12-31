# 2. Dataverse

**Start the trials now**, once the check in guide 1 works. They last 30 days, so begin when you have time for guides 3 to 6 in the next two weeks.

## Start the trials

1. **Power Apps:** open [make.powerapps.com](https://make.powerapps.com) with your work account. Start the **Power Apps Premium** trial when it offers one. If it doesn't, look in the Microsoft 365 admin center under **Marketplace** for a Power Apps Premium trial and assign the licence to yourself.
2. **Power Automate:** open [make.powerautomate.com](https://make.powerautomate.com) and start the **Premium** trial.
3. **Copilot Studio:** open [copilotstudio.microsoft.com](https://copilotstudio.microsoft.com) and start the trial.

Don't enter a card. If a trial asks for one, note the renewal date and turn off recurring billing straight away.

## Create the environment

1. Open [admin.powerplatform.microsoft.com](https://admin.powerplatform.microsoft.com). Select **Manage**, **Environments**, then **New**.
2. Name: `Onboarding Demo`. Type: **Trial** (not the subscription-based one). Region: your own.
3. Set **Add a Dataverse data store** to **Yes** and select **Next**.
4. Language: **English**. Leave **Deploy sample apps and data** off. Select **Save**.
5. When the state is **Ready**, open the environment and copy its **Environment URL**, such as `https://org12345.crm.dynamics.com`.

In every Microsoft page from here on, check that the environment in the top bar is **Onboarding Demo**.

## Create the tables

In Cloud Shell (sign in again with `az login --use-device-code` if it was closed):

```bash
cd ~/employee-onboarding/power-platform/dataverse
node setup.mjs https://YOUR-ORG.crm.dynamics.com --my-plan
```

It creates a solution named **Employee Onboarding** with three tables, HR's ten Standard Tasks, and a sample plan in your own name for testing the assistant. If it stops halfway, run it again. It skips what already exists.

**What it makes**

| Table | Holds |
|---|---|
| **New Hire** | Details from the letter, the letter itself, the plan's status and the Work Account |
| **Standard Task** | The tasks HR requires for everyone, with an owner and a due date counted from the start date |
| **Onboarding Task** | One New Hire's tasks. Together they are the Onboarding Plan |

There is no column for the salary or the password, on purpose.

## Check

1. In [make.powerapps.com](https://make.powerapps.com), select **Solutions**, then **Employee Onboarding**. You should see 3 tables and 4 choices.
2. Open the **Standard Task** table. You should see 10 rows. Change them if you like. The next plan uses your version.

**Capture:** the Standard Task rows, as `docs/images/standard-tasks.png`.

## Create the connector

The connector lets flows call the Azure functions.

1. Download [onboarding.swagger.json](../../power-platform/connector/onboarding.swagger.json) from GitHub to your computer.
2. In the **Employee Onboarding** solution, select **New**, **Automation**, **Custom connector**. Then use **Import an OpenAPI file** and choose the file. If the import isn't offered there, go to **Custom connectors** in the left menu, import it there, and add it to the solution afterwards.
3. On the **General** tab, replace the **Host** with your Function App address, without `https://`.
4. On the **Security** tab, check that it says **API Key**, `x-functions-key`, **Header**.
5. Select **Create connector**.
6. Get the key in Cloud Shell. Treat it like a password, and keep it out of the video:

   ```bash
   az functionapp keys list --resource-group rg-onboarding-demo \
     --name $(az functionapp list --resource-group rg-onboarding-demo --query "[0].name" -o tsv) \
     --query functionKeys.default -o tsv
   ```

7. On the **Test** tab, select **New connection** and paste the key.
8. Test **DraftPlan** with job title `Buyer`, start date `2027-03-01` and one standard task: title `Order a laptop`, owner `IT`, offset `-5`. The answer should be **200** with a list of tasks.

Don't test **CreateAccount** here. It creates a real account.

Next: [3. Flows](3-flows.md)
