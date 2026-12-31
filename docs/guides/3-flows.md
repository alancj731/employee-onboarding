# 3. Flows

You build three flows. The assistant's flow comes in guide 5.

**Tips that save time**

- Create each flow inside the solution: [make.powerautomate.com](https://make.powerautomate.com), **Solutions**, **Employee Onboarding**, **New**, **Automation**, **Cloud flow**.
- **Rename each step exactly as written here, before you add the next one.** The expressions find steps by name.
- To enter an expression, click in the field, select **fx**, paste it and select **Add**. If a field takes plain text, this guide says so.
- Step names can't contain `?`, `<`, `>`, `%`, `&`, `\` or `/`. The flow won't save if they do.
- In the classic designer, some things are elsewhere: enter expressions on the **Expression** tab of the panel that opens beside a field, and find **Rename**, **Settings** and **Configure run after** under a step's three dots.
- For choice columns, open the list, pick **Enter custom value** and use the number or expression given here.

| Number | Plan Status | Task Status | Owner Role | Task Source |
|---|---|---|---|---|
| 726360000 | Draft | Draft | HR | Standard |
| 726360001 | Waiting for approval | Open | IT | Suggested |
| 726360002 | Changes needed | Done | Manager | Follow-up |
| 726360003 | Setting up | | New Hire | |
| 726360004 | In progress | | | |
| 726360005 | Complete | | | |

---

## Flow 1: Read offer letter

New **Instant** flow. Name: `Read offer letter`. Trigger: **When Power Apps calls a flow (V2)**.

1. **Trigger.** Add an input, type **Text**, name `NewHireId`.
2. Add a **Scope**. Rename it `Read`. Put steps 3 to 5 inside it.
3. **Dataverse: Download a file or an image.** Rename: `Get letter`
   - Table name: **New Hires**
   - Row ID: `NewHireId` from the trigger
   - Column name: **Offer Letter**
4. **Onboarding Services: Read an offer letter.** Rename: `Read letter`
   - File content: `base64(body('Get_letter'))`
5. **Dataverse: Update a row.** Rename: `Save details`
   - Table name: **New Hires**. Row ID: `NewHireId`
   - Select **Show all** under Advanced parameters and fill in:

   | Column | Expression |
   |---|---|
   | Full Name | `if(empty(body('Read_letter')?['details']?['fullName']), 'Name not found', body('Read_letter')?['details']?['fullName'])` |
   | Personal Email | `body('Read_letter')?['details']?['personalEmail']` |
   | Job Title | `body('Read_letter')?['details']?['jobTitle']` |
   | Department | `body('Read_letter')?['details']?['department']` |
   | Location | `body('Read_letter')?['details']?['location']` |
   | Start Date | `if(empty(body('Read_letter')?['details']?['startDate']), null, body('Read_letter')?['details']?['startDate'])` |
   | Manager Name | `body('Read_letter')?['details']?['managerName']` |
   | Letter Note | `body('Read_letter')?['message']` |

6. Below the scope: **Dataverse: Update a row.** Rename: `Note the failure`
   - Table name: **New Hires**. Row ID: `NewHireId`
   - Letter Note (plain text): `The letter could not be read. Please type in the details.`
   - **Settings**, **Run after**: under `Read`, clear **Is successful** and tick **Has failed** and **Has timed out**.
7. **Respond to a Power App or flow.** Add a **Text** output named `result` with the value `done`.
   - **Settings**, **Run after**: under `Note the failure`, tick **Is successful** and **Is skipped**.

Save. You test it with the app in guide 4.

---

## Flow 2: Draft onboarding plan

New **Instant** flow. Name: `Draft onboarding plan`. Same trigger, with the same `NewHireId` text input.

1. **Dataverse: Get a row by ID.** Rename: `Get New Hire`. Table: **New Hires**. Row ID: `NewHireId`.
2. **Dataverse: List rows.** Rename: `List old draft`
   - Table name: **Onboarding Tasks**
   - Filter rows: type `_lk_newhireid_value eq `, insert `NewHireId` from the trigger, then type ` and lk_taskstatus eq 726360000`
3. **Apply to each.** Rename: `Delete old draft`. Input: `outputs('List_old_draft')?['body/value']`
   - Inside: **Dataverse: Delete a row.** Table: **Onboarding Tasks**. Row ID: `item()?['lk_onboardingtaskid']`
4. **Dataverse: List rows.** Rename: `List Standard Tasks`. Table: **Standard Tasks**. Sort by: `lk_order asc`
5. **Data Operation: Select.** Rename: `Prepare tasks`
   - From: `outputs('List_Standard_Tasks')?['body/value']`
   - Map:

   | Key | Expression |
   |---|---|
   | `title` | `item()?['lk_title']` |
   | `description` | `item()?['lk_description']` |
   | `owner` | `item()?['lk_owner@OData.Community.Display.V1.FormattedValue']` |
   | `dueOffsetDays` | `item()?['lk_dueoffsetdays']` |

6. **Onboarding Services: Draft an Onboarding Plan.** Rename: `Draft plan`

   | Field | Expression |
   |---|---|
   | Job title | `outputs('Get_New_Hire')?['body/lk_jobtitle']` |
   | Department | `coalesce(outputs('Get_New_Hire')?['body/lk_department'], '')` |
   | Location | `coalesce(outputs('Get_New_Hire')?['body/lk_location'], '')` |
   | Start date | `outputs('Get_New_Hire')?['body/lk_startdate']` |
   | Standard tasks | Select the **Switch to input entire array** icon, then `body('Prepare_tasks')` |

   Don't add the name. The AI doesn't need it, and the function would drop it anyway.
7. **Apply to each.** Rename: `Save each task`. Input: `body('Draft_plan')?['tasks']`
   - **Settings**: turn on **Concurrency control** and set it to 10. This makes it faster.
   - Inside: **Dataverse: Add a new row.** Rename: `Add task`. Table: **Onboarding Tasks**. Show all parameters:

   | Column | Expression |
   |---|---|
   | Title | `item()?['title']` |
   | Description | `item()?['description']` |
   | Due Date | `item()?['dueDate']` |
   | Order | `item()?['order']` |
   | Reason | `item()?['reason']` |
   | Owner Role | `if(equals(item()?['owner'],'HR'),726360000,if(equals(item()?['owner'],'IT'),726360001,if(equals(item()?['owner'],'Manager'),726360002,726360003)))` |
   | Task Source | `if(equals(item()?['source'],'Suggested'),726360001,726360000)` |
   | Task Status | `726360000` |
   | New Hire | `concat('lk_newhires(', triggerBody()?['text'], ')')` |

   `triggerBody()?['text']` is the `NewHireId` input. If yours has another name, pick `NewHireId` from the list instead.
8. **Respond to a Power App or flow.** Text output `suggestions`: `body('Draft_plan')?['suggestions']`

---

## Flow 3: Approve and set up

New **Automated** flow. Name: `Approve and set up`. Trigger: Dataverse, **When a row is added, modified or deleted**.

1. **Trigger**
   - Change type: **Modified**. Table name: **New Hires**. Scope: **Organization**
   - Select columns: `lk_planstatus`
   - Filter rows: `lk_planstatus eq 726360001`
2. **Dataverse: List rows.** Rename: `List tasks`. Table: **Onboarding Tasks**. Sort by: `lk_order asc`
   - Filter rows: type `_lk_newhireid_value eq `, then insert **New Hire** (the unique identifier) from the trigger
3. **Data Operation: Select.** Rename: `Write lines`. From: `outputs('List_tasks')?['body/value']`
   - Select the icon that switches the map to text mode, then:

   ```
   concat('- **', item()?['lk_title'], '** (', item()?['lk_owner@OData.Community.Display.V1.FormattedValue'], ', due ', item()?['lk_duedate'], ')', if(equals(item()?['lk_source'], 726360001), concat(' **AI suggestion:** ', item()?['lk_reason']), ''))
   ```

4. **Data Operation: Join.** Rename: `Join lines`. From: `body('Write_lines')`. Join with: `decodeUriComponent('%0A')`
5. **Approvals: Start and wait for an approval.** Rename: `Ask the manager`
   - Approval type: **Approve/Reject - First to respond**
   - Title: type `Onboarding Plan for ` and insert **Full Name**
   - Assigned to: **Manager Email** from the trigger
   - Details: insert **Job Title**, type ` starts on `, insert **Start Date**, press Enter twice, then insert `body('Join_lines')`

   The first approval in a new environment can take 10 minutes, because Microsoft sets up its tables then. Do one before you record.
6. **Condition.** Rename: `Approved` Left side: `outputs('Ask_the_manager')?['body/outcome']`. **is equal to**. Right side: `Approve`

### If it is rejected (False)

**Dataverse: Update a row.** Rename: `Back to HR`. Table: **New Hires**. Row ID: **New Hire** from the trigger.

- Plan Status: `726360002`
- Manager Comment: `first(outputs('Ask_the_manager')?['body/responses'])?['comments']`

### If it is approved (True)

1. **Dataverse: Update a row.** Rename: `Start setup`. Same table and row. Plan Status: `726360003`. Manager Comment: `null` (as an expression).
2. **Onboarding Services: Create a Work Account.** Rename: `Create account`
   - Full name, Job title, Department: from the trigger

   Open its **Settings** and change three things **before you run it**:

   | Setting | Value | Why |
   |---|---|---|
   | **Secure inputs** and **Secure outputs** | On | Hides the password from the run history |
   | **Retry policy** | None | A second try could create a second account |

3. **Condition.** Rename: `Account created` Left side: `equals(outputs('Create_account')?['statusCode'], 201)`. **is equal to**. Right side, as an expression: `true`
   - **Settings**, **Run after**: under `Create account`, tick **Is successful**, **Has failed** and **Has timed out**.

   **If true:**

   a. **Dataverse: Update a row.** Rename: `Save username`. Table: **New Hires**, same row. Work Account: `body('Create_account')?['username']`

   b. **Office 365 Outlook: Send an email (V2).** Rename: `Welcome email`
      - To: **Personal Email** from the trigger. Subject: `Welcome to Larkfield Goods`
      - Body: insert **Full Name** and `body('Create_account')?['username']` where shown

      ```
      Hello [Full Name],

      Your work account is ready. Your username is:

      [username]

      Your initial password arrives in a separate email. Sign in at https://myaccount.microsoft.com and choose your own password.

      Larkfield Goods HR
      ```

   c. **Office 365 Outlook: Send an email (V2).** Rename: `Password email`
      - To: **Personal Email**. Subject: `Your initial password`
      - Body: type `Your initial password is ` and insert `body('Create_account')?['initialPassword']`, then type ` and you will be asked to change it when you first sign in.`
      - **Settings**: turn on **Secure inputs** and **Secure outputs**.

   **If false:**

   a. **Dataverse: Add a new row.** Rename: `Add IT task`. Table: **Onboarding Tasks**
      - Title: `Create the work account by hand`
      - Description: `Automatic creation failed. Check Active users in the Microsoft 365 admin center first, because the account may already exist.`
      - Due Date: `utcNow('yyyy-MM-dd')`
      - Owner Role: `726360001`. Task Source: `726360002`. Task Status: `726360001`. Order: `0`
      - New Hire: `concat('lk_newhires(', triggerOutputs()?['body/lk_newhireid'], ')')`

   b. **Microsoft Teams: Post message in a chat or channel.** Rename: `Alert IT`
      - Post as: **Flow bot**. Post in: **Chat with Flow bot**. Recipient: your own address, because you play IT
      - Message: type `The work account could not be created for `, insert **Full Name**, then type `. IT has a task to create it by hand.`

4. Below that condition, still inside **True**: **Apply to each.** Rename: `Open tasks`. Input: `outputs('List_tasks')?['body/value']`
   - **Settings**, **Run after**: under `Account created`, tick **Is successful** and **Has failed**, so a failed email doesn't hold up the plan.
   - Inside: **Dataverse: Update a row.** Table: **Onboarding Tasks**. Row ID: `item()?['lk_onboardingtaskid']`. Task Status: `726360001`
5. **Dataverse: Update a row.** Rename: `Plan in progress`. Table: **New Hires**, same row. Plan Status: `726360004`

Save, and open **Flow checker** at the top. It should show no errors.

## Check the password is hidden

After your first full run in guide 4, open the run and select `Create account` and `Password email`. Both must say the content isn't shown because of security settings. **If you can read the password there, stop and turn on the secure settings.**

One copy remains: the password email is in your own **Sent Items**. It stops working once the New Hire changes the password. Delete it anyway.

**Capture**, with the steps collapsed so they fit:

- Flow 3 from the trigger to `Approved`, as `docs/images/flow-approval.png`
- A successful run with `Create account` open and its content hidden, as `docs/images/flow-secure-outputs.png`

Next: [4. App](4-app.md)
