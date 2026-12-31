# 4. App

Three screens: **New Hires**, **Add New Hire** and **Onboarding Plan**.

## Set up

1. In the **Employee Onboarding** solution: **New**, **App**, **Canvas app**. Name: `Onboarding`. Format: **Tablet**.
2. **Data**, **Add data**: add **New Hires** and **Onboarding Tasks**.
3. **Power Automate** (left bar), **Add flow**: add `Read offer letter` and `Draft onboarding plan`.
   The app drops the spaces, so formulas use the names shown in small text there: `Readofferletter` and `Draftonboardingplan`.
4. Add two more blank screens. Rename all three: `scrHires`, `scrAdd`, `scrPlan`.

To set a formula, select the control, choose the property on the left of the formula bar and paste. **Rename each control as written here**, because the formulas use the names.

If a choice such as `'Plan Statuses'.Draft` shows an error, type `'Plan Statuses` and pick the name the app suggests. It may add the table name in brackets.

**Shortcut:** the labels, buttons and galleries of each screen are in [power-platform/app](../../power-platform/app). Copy a file's contents, right-click the screen with the same name in **Tree view** and choose **Paste code**. You still make the two forms by hand and set their formulas and each screen's OnVisible, as described below.

---

## Screen 1: New Hires (`scrHires`)

1. **Text label**, Text: `"New Hires"`, size 28.
2. **Button** `btnNew`, Text: `"Add New Hire"`
   - OnSelect: `Set(varHire, Blank()); Set(varStep, 1); NewForm(frmLetter); Navigate(scrAdd)`
3. **Blank vertical gallery** `galHires`
   - Items: `Sort('New Hires', 'Start Date', SortOrder.Descending)`
   - OnSelect: `Set(varHire, ThisItem); Navigate(scrPlan)`
4. Inside the gallery, five labels:

   | Shows | Text |
   |---|---|
   | Name | `ThisItem.'Full Name'` |
   | Job | `ThisItem.'Job Title' & " · " & ThisItem.Department` |
   | Start | `Text(ThisItem.'Start Date', "mmm d, yyyy")` |
   | Status | `Text(ThisItem.'Plan Status')` |
   | Progress | see below |

   ```
   With(
       { tasks: Filter('Onboarding Tasks', 'New Hire'.'New Hire' = ThisItem.'New Hire') },
       If(
           IsEmpty(tasks), "No plan yet",
           CountIf(tasks, 'Task Status' = 'Task Statuses'.Done) & " of " & CountRows(tasks) & " done"
       )
   )
   ```

5. The screen's OnVisible: `Refresh('New Hires'); Refresh('Onboarding Tasks')`

---

## Screen 2: Add New Hire (`scrAdd`)

### Step 1: the letter

1. **Edit form** `frmLetter`. DataSource: `'New Hires'`. DefaultMode: `FormMode.New`. Visible: `varStep = 1`
2. **Edit fields**: keep only **Full Name** and **Offer Letter**.
3. Select the **Full Name** card, unlock it under **Advanced**, and set the card's Default to `"New offer letter"` and its Visible to `false`.
4. **Button** `btnRead`, Text: `If(varBusy, "Reading the letter...", "Read letter")`
   - Visible: `varStep = 1`
   - DisplayMode: `If(varBusy, DisplayMode.Disabled, DisplayMode.Edit)`
   - OnSelect: `Set(varBusy, true); SubmitForm(frmLetter)`
5. `frmLetter` OnFailure: `Set(varBusy, false)`
6. `frmLetter` OnSuccess:

   ```
   Set(varHire, frmLetter.LastSubmit);
   Readofferletter.Run(Text(varHire.'New Hire'));
   Refresh('New Hires');
   Set(varHire, LookUp('New Hires', 'New Hire' = varHire.'New Hire'));
   EditForm(frmDetails);
   Set(varStep, 2);
   Set(varBusy, false)
   ```

**If the Offer Letter card has no upload box:** insert an **Attachments** control named `attLetter` from any other form, set its Items to `Blank()` and MaxAttachments to `1`. Then replace the button's `SubmitForm(frmLetter)` with the following, and paste step 6 after it without its first line:

```
Set(varHire, Patch('New Hires', Defaults('New Hires'), {
    'Full Name': "New offer letter",
    'Offer Letter': { FileName: First(attLetter.Attachments).Name, Value: First(attLetter.Attachments).Value }
}));
```

### Step 2: check and correct

1. **Text label** `lblNote`. Text: `varHire.'Letter Note'`. Visible: `varStep = 2`
2. **Edit form** `frmDetails`. DataSource: `'New Hires'`. Item: `varHire`. Visible: `varStep = 2`
3. **Edit fields**, in this order: Full Name, Personal Email, Job Title, Department, Location, Start Date, Manager Name, Manager Email. Remove the others.
4. For Full Name, Personal Email, Job Title, Start Date and Manager Email: unlock the card and set **Required** to `true`.
5. **Button** `btnDraft`, Text: `If(varBusy, "Drafting the plan...", "Save and draft plan")`
   - Visible: `varStep = 2`
   - DisplayMode, which also checks that both email addresses look right:

     ```
     If(
         varBusy || !frmDetails.Valid ||
         !IsMatch('Personal Email_DataCard1'.Update, Match.Email) ||
         !IsMatch('Manager Email_DataCard1'.Update, Match.Email),
         DisplayMode.Disabled,
         DisplayMode.Edit
     )
     ```

     Without the check, one extra dot in the address stops both emails after the account exists, and nobody has the password. If that happens, reset the password in the Microsoft 365 admin center.
   - OnSelect: `Set(varBusy, true); SubmitForm(frmDetails)`
6. `frmDetails` OnFailure: `Set(varBusy, false)`
7. `frmDetails` OnSuccess:

   ```
   Set(varHire, frmDetails.LastSubmit);
   Set(varSuggestions, Draftonboardingplan.Run(Text(varHire.'New Hire')).suggestions);
   If(varSuggestions = "unavailable", Notify("AI suggestions are unavailable. The plan has the standard tasks.", NotificationType.Warning));
   Refresh('Onboarding Tasks');
   Set(varBusy, false);
   Navigate(scrPlan)
   ```

8. **Button**, Text: `"Cancel"`. OnSelect: `ResetForm(frmLetter); ResetForm(frmDetails); Navigate(scrHires)`

**Manager Email** isn't in the letter. Type your own work address, because you play the manager.

---

## Screen 3: Onboarding Plan (`scrPlan`)

1. OnVisible, and also the OnSelect of a **Refresh** icon:

   ```
   Refresh('New Hires'); Refresh('Onboarding Tasks');
   Set(varHire, LookUp('New Hires', 'New Hire' = varHire.'New Hire'))
   ```

2. **Text labels**

   | Text | Visible |
   |---|---|
   | `varHire.'Full Name'` | always |
   | `Text(varHire.'Plan Status')` | always |
   | `"Work account: " & varHire.'Work Account'` | `!IsBlank(varHire.'Work Account')` |
   | `"Manager's comment: " & varHire.'Manager Comment'` | `!IsBlank(varHire.'Manager Comment')` |

3. **Button**, Text: `"Send to manager"`
   - Visible: `varHire.'Plan Status' = 'Plan Statuses'.Draft || varHire.'Plan Status' = 'Plan Statuses'.'Changes needed'`
   - OnSelect: `Set(varHire, Patch('New Hires', varHire, { 'Plan Status': 'Plan Statuses'.'Waiting for approval' }))`
4. **Button**, Text: `"Edit details"`. Same Visible.
   - OnSelect: `Set(varStep, 2); EditForm(frmDetails); Navigate(scrAdd)`

   Saving the details drafts the plan again, so AI suggestions may change.
5. **Blank vertical gallery** `galTasks`. Items:

   ```
   Sort(Filter('Onboarding Tasks', 'New Hire'.'New Hire' = varHire.'New Hire'), Order)
   ```

6. Inside the gallery:

   | Control | Property | Formula |
   |---|---|---|
   | Label | Text | `ThisItem.Title` |
   | Label | Text | `Text(ThisItem.'Owner Role') & " · due " & Text(ThisItem.'Due Date', "mmm d")` |
   | Label `lblAI`, with a coloured fill | Text | `"AI suggestion"` |
   | | Visible | `ThisItem.'Task Source' = 'Task Sources'.Suggested` |
   | Label, small | Text | `ThisItem.Reason` |
   | Label | Text | `Text(ThisItem.'Task Status')` |
   | Button | Text | `"Mark done"` |
   | | Visible | `ThisItem.'Task Status' = 'Task Statuses'.Open` |
   | | OnSelect | below |
   | Trash icon | Visible | `ThisItem.'Task Source' = 'Task Sources'.Suggested && ThisItem.'Task Status' = 'Task Statuses'.Draft && varHire.'Plan Status' <> 'Plan Statuses'.'Waiting for approval'` |
   | | OnSelect | `Remove('Onboarding Tasks', ThisItem)` |

   **Mark done**, OnSelect:

   ```
   Patch('Onboarding Tasks', ThisItem, { 'Task Status': 'Task Statuses'.Done });
   If(
       CountRows(Filter('Onboarding Tasks', 'New Hire'.'New Hire' = varHire.'New Hire', 'Task Status' <> 'Task Statuses'.Done)) = 0,
       Set(varHire, Patch('New Hires', varHire, { 'Plan Status': 'Plan Statuses'.Complete }))
   )
   ```

7. **Back** icon, OnSelect: `Navigate(scrHires)`

Save and **Publish**.

---

## Check: one full run

Use a test person first, not Maria, so that her username is free for the recording.

1. **Add New Hire**, upload `samples/offer-letters/daniel-okafor.pdf`, select **Read letter**. The note should say the email and location are missing.
2. Type them in, using your spare address as the personal email. Add your own address as Manager Email. Select **Save and draft plan**.
3. Check the plan: ten Standard Tasks, then up to five with the AI label and a reason.
4. **Send to manager**. In Teams, open **Approvals** and **reject** it with a comment.
5. Refresh the plan. The status is **Changes needed** and the comment shows. Send it again.
6. **Approve** it. After a minute, refresh: the status is **In progress** and the Work Account is filled in.
7. Look in the spare mailbox for two emails. Check the junk folder too.
8. Do the password check at the end of [guide 3](3-flows.md#check-the-password-is-hidden).
9. Upload `unreadable-scan.pdf` for a third person. The app should ask you to type everything.

**Capture**, with **Play** on so the editor doesn't show, and no real addresses in view:

- New Hires with two or more people: `docs/images/app-new-hires.png`
- The form after reading a letter: `docs/images/app-check-details.png`
- A draft plan with an AI label and reason: `docs/images/app-plan.png`
- The approval in Teams: `docs/images/teams-approval.png`

Next: [5. Assistant](5-assistant.md)
