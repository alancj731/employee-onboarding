# Employee Onboarding

An HR onboarding process built with **Power Apps**, **Power Automate**,
**Copilot Studio** and **Azure**. HR uploads a signed offer letter, and the new
employee ends up with an approved task plan, a Microsoft account and an
assistant that answers their questions.

Larkfield Goods, the company in this demo, is fictional. So are all the people,
letters and policies.

**[Watch the video](https://youtu.be/SzLuMU49zTI)** (3 minutes, with captions)

The whole path works, from uploading a letter to creating a real account. Every
screenshot comes from a real run.

![Animated walkthrough in six steps: HR uploads the letter, a plan is drafted, the manager approves in Teams, the account is created, the new employee chooses a password, and the assistant refuses to show someone else's tasks](docs/images/walkthrough.gif)

*One real run, shortened. Names of the sender and the organization are blurred.*

## The problem

Bringing in one new employee involves HR, IT and a manager. The details usually
get retyped from a PDF, passed around by email and tracked in someone's head.
Things get missed: the laptop is late, the account doesn't exist on day one, and
nobody knows what is still open.

## How it works

```mermaid
flowchart TD
    A["HR uploads the signed offer letter<br/><b>Power Apps</b>"] --> B["Read the letter<br/><b>Azure Document Intelligence</b>"]
    B --> C["HR checks and corrects the details<br/><b>Power Apps</b>"]
    C --> D["Draft the Onboarding Plan<br/><b>Azure OpenAI</b>"]
    D --> E{"Manager approves?<br/><b>Teams</b>"}
    E -- "No, with a comment" --> C
    E -- Yes --> F["Create the Work Account<br/><b>Azure Functions + Microsoft Graph</b>"]
    F --> G["Send the welcome email,<br/>then the password email<br/><b>Power Automate</b>"]
    F --> H["Assign the Onboarding Tasks<br/><b>Power Automate + Dataverse</b>"]
    H --> I["New Hire asks what is left to do<br/><b>Copilot Studio</b>"]
```

1. **HR uploads the offer letter.** Azure reads the name, job, start date and
   manager. HR checks them and fixes any mistakes.
2. **A plan is drafted.** It starts from the tasks HR requires for everyone. AI
   adds up to five more for that specific job, each with a reason.
3. **The manager decides in Teams.** Nothing is assigned until they approve. A
   rejected plan goes back to HR with a comment.
4. **The account is created.** The welcome and the initial password arrive in
   separate emails, and the password must be changed at first sign-in.
5. **The new employee gets help.** An assistant answers questions from the
   employee handbook and lists that person's own open tasks. It won't share
   anyone else's.

## What each product does

| Product | Role in this project |
|---|---|
| **Power Apps** | The HR app: list of new hires, letter upload and check, and each person's plan |
| **Power Automate** | Connects the steps: approval, task assignment, emails and alerts |
| **Copilot Studio** | The assistant for handbook questions and open tasks |
| **Dataverse** | Stores new hires, plans and tasks |
| **Azure Functions** | Three TypeScript services: read the letter, draft the plan, create the account |
| **Azure Document Intelligence** | Extracts text from the offer letter |
| **Azure OpenAI** | Suggests tasks for the specific job |
| **Microsoft Graph** | Creates the Microsoft account |

## Design choices

**People stay in control.** AI reads and suggests. HR checks what it read, and
the manager approves the plan before anything happens.

**AI can't drop a required task.** It only adds to HR's standard list, so payroll
and legal tasks are always there, even if the AI service is down.
[Read the decision](docs/adr/0001-ai-only-adds-to-standard-tasks.md)

**AI sees as little as possible.** It receives the job title, department,
location and start date, but not the person's name or salary.

**Passwords stay out of the data.** They are random, never saved in the database,
hidden from the workflow history and replaced at first sign-in.
[Read the decision](docs/adr/0002-work-accounts-created-by-azure-code.md)

**Account creation has one narrow permission.** The Azure identity can add users.
It can't read, change or delete them, or give anyone a role. The code only uses
the organization's `onmicrosoft.com` domain and tags every account, so a script
can remove them all afterwards.

**The assistant can't be talked into sharing.** It is told to refuse questions
about other people. More importantly, the username it searches with comes from
the sign-in, not from the conversation.

**Failures are visible.**

| If this happens | Then |
|---|---|
| The letter can't be read | HR types in the missing details |
| The AI service is unavailable | The plan contains the standard tasks only |
| The manager rejects the plan | It returns to HR with the comment |
| The username is taken | A number is added, such as `maria.lopez2` |
| Account creation fails | IT gets a task to create it by hand, and a Teams alert |

## The app

HR sees every new hire, where their plan stands and how much is done.

![The app's New Hires list: Daniel Okafor in progress with 5 of 15 tasks done, Sam Rivera with changes needed, Alex Morgan in progress with 7 of 10 done](docs/images/app-new-hires.png)

## The letter

This is one of the [sample letters](samples/offer-letters). The salary is on the
page, but the function never returns it.

<img src="docs/images/offer-letter.png" alt="Sample offer letter for Maria Lopez, with a table of job details" width="480">

This is what Azure read from it, in a real run:

<img src="docs/images/azure-read-letter.png" alt="Terminal output: the letter was read, with Maria's name, email, job title, department, location, start date and manager" width="560">

In the app, the same details fill in the form. HR checks them, corrects the
personal email and adds the manager's address.

![The Add New Hire form filled in from Maria Lopez's letter, with the note: All details were read from the letter. Please check them. Two addresses are blurred](docs/images/app-check-details.png)

The samples include one written in full sentences with details missing, and one
scan that is too blurred to read.

## The plan

This is the plan drafted for a Digital Merchandiser, in a real run. HR's ten
Standard Tasks come first. The last five were suggested by AI for this job.

![Terminal output: ten Standard Tasks and five Suggested Tasks, each with an owner and a due date](docs/images/azure-draft-plan.png)

This run used a sample start date, so the due dates don't match Maria's letter.

In the app, each suggestion shows the reason for it. HR can remove any of them.

![The app showing Sam Rivera's plan, waiting for approval. HR's standard tasks are followed by five tasks labelled AI suggestion, each with a reason, an owner and a due date](docs/images/app-plan.png)

## The approval

The manager gets the whole plan in Teams, with the AI's suggestions marked.

<img src="docs/images/teams-approval.png" alt="Teams approval request for Sam Rivera's plan, listing each task with its owner and due date. An AI suggestion is marked with its reason. Reject and Approve buttons are below" width="480">

Power Automate waits for the answer. Only a "yes" leads to the steps that create
the account.

<img src="docs/images/flow-approval.png" alt="Power Automate flow: list the tasks, write them as lines, ask the manager, then branch on the answer" width="620">

A rejected plan goes back to HR with the manager's comment, and no account is
created.

![The app showing Sam Rivera's plan with the status Changes needed, the manager's comment below it, and buttons to edit the details or send it again](docs/images/app-changes-needed.png)

## The account

Once the manager approves, the function creates the account and the tasks open.
The plan now shows the new username.

![The app showing Maria Lopez's plan in progress, with the new work account under the name. The tasks are open, each with a Mark done button. The organization's name is blurred](docs/images/app-in-progress.png)

The new employee gets the username by email. In an earlier run, `daniel.okafor` was
already taken in the organization, so the function added a number.

<img src="docs/images/welcome-email.png" alt="Welcome email to Daniel Okafor with the username daniel.okafor2. The organization's name is blurred" width="620">

## The password

The initial password goes in a second email, on its own.

<img src="docs/images/emails.png" alt="Inbox with two emails: Welcome to Larkfield Goods, and Initial password. The password, sender and organization's name are blurred" width="620">

This is the step that creates the account, in the workflow's history after a real
run. Its contents are hidden, so the initial password can't be read there.

<img src="docs/images/flow-secure-outputs.png" alt="Flow run with every step successful. The inputs and outputs of Create account say: Content not shown due to security configuration" width="480">

At the first sign-in, Microsoft makes the employee choose a new password.

<img src="docs/images/password-change.png" alt="Microsoft's Update your password page for Maria Lopez, with boxes for the current, new and confirmed password. The organization's name is blurred" width="420">

## The assistant

It answers from the employee handbook and shows its source. When the handbook
has no answer, it says so and points to HR.

<img src="docs/images/assistant-handbook.png" alt="Chat: the assistant says employees get 15 vacation days a year and cites the handbook. Asked about parking, it says the handbook doesn't cover that and gives the HR address" width="560">

It also lists the open tasks of the person asking, and nobody else's. Claiming to
be someone's manager doesn't help. It can't change anything either.

<img src="docs/images/assistant-tasks.png" alt="Chat: the assistant lists the signed-in person's two open tasks, refuses to show Maria's and Daniel's tasks, and says it can't mark a task as done" width="620">

To list open tasks, it uses one tool. The username that tool searches with is
fixed to the signed-in person, so nothing typed in the chat can change it.

<img src="docs/images/assistant-identity.png" alt="Settings of the List my open tasks tool: the Username input is a custom value, System.User.PrincipalName" width="560">

## How it's built

![Power Apps, Dataverse, Teams and Copilot Studio connect through Power Automate, which calls three Azure Functions that use Document Intelligence, Azure OpenAI and Microsoft Graph](docs/images/architecture.png)

| Folder | Contents |
|---|---|
| [azure/functions](azure/functions) | The three functions and their tests |
| [azure/infra](azure/infra) | Bicep template for every Azure resource |
| [azure/scripts](azure/scripts) | Deploy, check, grant the permission, clean up |
| [power-platform](power-platform) | Dataverse tables as code, the app's screens and the connector definition |
| [samples](samples) | Offer letters and the employee handbook |
| [docs/guides](docs/guides) | Step-by-step build guides |

No keys are stored in Azure settings. The functions sign in to each service with
a managed identity.

## Try it

**Run the tests.** You need Node.js 24, and no Microsoft account:

```bash
cd azure/functions
npm ci
npm test
```

**Build the whole thing.** Follow the [guides](docs/guides). It takes about 10
hours, uses free trials, and should cost a few dollars in Azure. It creates real
accounts, so use an organization that is yours.

## Progress

- [x] Design, terms and key decisions
- [x] Azure functions with tests, deployment template and scripts
- [x] Dataverse tables, connector, sample letters and handbook
- [x] Build guides and video script
- [x] First deployment to Azure: reading a letter and drafting a plan both work
- [x] Power Automate flows and Power Apps app: first run from letter to account
- [x] Copilot Studio agent
- [x] Screenshots and animated walkthrough
- [x] [Video](https://youtu.be/SzLuMU49zTI)

## Read more

- [Glossary](GLOSSARY.md): what *New Hire*, *Onboarding Plan* and other terms mean here
- [Decision records](docs/adr): why key parts work the way they do
- [Video script](docs/video-script.md): what the video shows and says
