# 6. Record and clean up

## Prepare, the day before

1. Do one full run with Daniel, as in guide 4, so nothing runs for the first time on camera.
2. Leave Daniel's plan in the app with a few tasks marked done. The list looks better with two people.
3. Open every page you need in its own tab, already signed in:
   - The app, on **New Hires**
   - Teams, on **Approvals**
   - The spare mailbox
   - Copilot Studio, on the **Test** pane
   - The [architecture picture](../images/architecture.png)
4. Open a **private window** for Maria's sign-in at `myaccount.microsoft.com`.
5. Turn off notifications, hide bookmarks and set the zoom to 125%.
6. Look for things that shouldn't be public: your email address, your organization's name, other people's names. Plan to blur what you can't hide.

## Record

Follow the [video script](../video-script.md). Record each scene as its own clip. If one goes wrong, repeat only that one.

- **Windows:** Snipping Tool records the screen. Clipchamp joins the clips and can blur an area.
- **Mac:** Shift + Command + 5 records. iMovie joins the clips.

**Blur the initial password** in the email and wherever it is typed or pasted. Check the finished video one frame at a time around those moments.

## Screenshots

Every picture in the README comes from a real run. Crop out the browser bar, your
name and any real email address. Never show a password or a key.

| Picture | File in `docs/images` | Done |
|---|---|---|
| Sample offer letter | `offer-letter.png` | Yes |
| Details read from the letter | `azure-read-letter.png` | Yes |
| Plan drafted on Azure | `azure-draft-plan.png` | Yes |
| Approval flow | `flow-approval.png` | Yes |
| Hidden password in the run history | `flow-secure-outputs.png` | Yes |
| New Hires list with progress | `app-new-hires.png` | Yes |
| Form filled in from a letter | `app-check-details.png` | Yes |
| Plan with AI suggestions and reasons | `app-plan.png` | Yes |
| Plan in progress, with the new account | `app-in-progress.png` | Yes |
| Approval request in Teams | `teams-approval.png` | Yes |
| Rejected plan with the manager's comment | `app-changes-needed.png` | Yes |
| Welcome email with the username | `welcome-email.png` | Yes |
| Both emails in the inbox list, not opened | `emails.png` | Yes |
| Forced password change | `password-change.png` | Yes |
| Handbook answer in the assistant | `assistant-handbook.png` | Yes |
| Username fixed to the signed-in person | `assistant-identity.png` | Yes |
| Own tasks, then the refusal | `assistant-tasks.png` | Yes |
| Animated walkthrough, made from the video | `walkthrough.gif` | Yes |

## Clean up, after the video is finished

In Cloud Shell:

```bash
cd ~/employee-onboarding/azure/scripts
./cleanup.sh
```

This only shows what it would remove. If the list has the demo accounts and nothing else:

```bash
./cleanup.sh --confirm
```

It removes the app's permission first, then the accounts. To delete everything in Azure too:

```bash
./cleanup.sh --confirm --azure
```

Then, by hand:

1. Delete the password emails from your **Sent Items**.
2. Check the trials in the Microsoft 365 admin center under **Billing**, **Your products**. Turn off recurring billing where it is on.
3. To keep a copy of the app and flows, export the **Employee Onboarding** solution before the trial environment expires. **Don't put the export on GitHub without checking it.** It can hold your email address.
