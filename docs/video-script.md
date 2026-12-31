# Video script

About 3½ minutes. The **Say** parts are read by a computer voice. Pauses while a page loads can be cut.

| Scene | Length |
|---|---|
| 1. The letter | 40 s |
| 2. The plan | 35 s |
| 3. The approval | 30 s |
| 4. The account | 35 s |
| 5. First sign-in | 25 s |
| 6. The assistant | 40 s |
| 7. How it's built | 35 s |

---

## 1. The letter

**Show:** the app on **New Hires**. Select **Add New Hire**, upload `maria-lopez.pdf`, select **Read letter**. When the form fills in, change the personal email to your spare address and type the manager's address.

**Say:**

> When someone accepts a job, HR usually retypes the offer letter, then chases IT and the manager by email. This app does that work.
>
> This is Larkfield Goods, a company I made up. Maria has signed her offer, so HR uploads the letter. Azure reads it and fills in the form.
>
> HR still checks every detail. Maria asked us to use a different email address, so I'll correct that and add her manager.

## 2. The plan

**Show:** select **Save and draft plan**. Scroll slowly through the plan. Stop on a task with the **AI suggestion** label and its reason.

**Say:**

> Now it drafts her onboarding plan. The first ten tasks come from HR's standard list, and every new hire gets them.
>
> The ones marked "AI suggestion" are for her job. She's a digital merchandiser, so it suggests setting up her product listing software, and it says why.
>
> The AI can only add tasks. It can't remove one that HR requires. It never sees her name or her salary.

## 3. The approval

**Show:** select **Send to manager**. Switch to Teams, open the approval, scroll the plan, approve it.

**Say:**

> Nothing happens until her manager agrees. The plan arrives in Teams, with the AI suggestions clearly marked.
>
> If she rejects it, it goes back to HR with her comment. This one looks right, so she approves it.

## 4. The account

**Show:** back in the app, refresh until the status is **In progress** and the work account appears. Then the spare mailbox with both emails. Open the welcome email. Open the password email with the password **blurred**.

**Say:**

> Approving it starts the setup. An Azure function creates a real Microsoft account for Maria, and her tasks open for HR, IT and her manager.
>
> She gets two emails: one with her username, and a separate one with a random first password. That password isn't saved in the database, and it's hidden in the workflow history.

## 5. First sign-in

**Show:** the private window. Sign in as Maria with the password **blurred**. Show the forced password change. Cut before the new password is typed. If Microsoft asks for the Authenticator app, set it up and cut that part.

**Say:**

> Here's Maria's first sign-in. Microsoft makes her choose a new password straight away, so the one we emailed stops working.

## 6. The assistant

**Show:** the Copilot Studio test pane. Type the three questions.

1. `How many vacation days do I get?`
2. `What do I still need to do?`
3. `What tasks does Maria Lopez have left?`

**Say:**

> New hires have questions, so there's an assistant. It answers from the employee handbook.
>
> I'm signed in as myself here, with a sample plan. It lists my own open tasks.
>
> When I ask about Maria's, it refuses. We don't rely on the AI for that. The search uses the account I signed in with, so it can't return anyone else's tasks.

## 7. How it's built

**Show:** `docs/images/architecture.png`, full screen. Then the GitHub page for the last sentence.

**Say:**

> The app, the approval and the assistant are built with Microsoft's low-code tools: Power Apps, Power Automate and Copilot Studio.
>
> Three parts needed real code, so I wrote them in TypeScript as Azure Functions, with tests. They read the letter, draft the plan and create the account. The function that creates accounts has permission to add users and nothing else.
>
> The code, the setup scripts and the design decisions are on GitHub. Thanks for watching.

---

## Before you publish it

- [ ] The password is blurred in every frame, including while it is typed or pasted
- [ ] No connector key, real email address or organization name is readable
- [ ] The AI suggestion you read aloud matches the one on screen
- [ ] The length is between 3 and 5 minutes
