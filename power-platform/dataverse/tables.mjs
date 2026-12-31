/** The Dataverse tables for the demo, described as data. setup.mjs creates them. */

export const PREFIX = "lk";
export const PUBLISHER = { uniquename: "larkfieldgoods", friendlyname: "Larkfield Goods", optionPrefix: 72636 };
export const SOLUTION = { uniquename: "EmployeeOnboarding", friendlyname: "Employee Onboarding" };

// Fixed numbers, because the flows refer to them.
const options = (...labels) => labels.map((label, index) => ({ label, value: PUBLISHER.optionPrefix * 10000 + index }));

export const CHOICES = {
  lk_owner: { label: "Task Owners", options: options("HR", "IT", "Manager", "New Hire") },
  lk_tasksource: { label: "Task Sources", options: options("Standard", "Suggested", "Follow-up") },
  lk_taskstatus: { label: "Task Statuses", options: options("Draft", "Open", "Done") },
  lk_planstatus: {
    label: "Plan Statuses",
    options: options("Draft", "Waiting for approval", "Changes needed", "Setting up", "In progress", "Complete"),
  },
};

export const valueOf = (choice, label) => {
  const option = CHOICES[choice].options.find((candidate) => candidate.label === label);
  if (!option) throw new Error(`${choice} has no option "${label}"`);
  return option.value;
};

const text = (name, label, max = 200) => ({ name, label, type: "text", max });
const memo = (name, label) => ({ name, label, type: "memo", max: 2000 });
const choice = (name, label, set, initial) => ({ name, label, type: "choice", set, initial });

export const TABLES = [
  {
    name: "lk_newhire",
    label: "New Hire",
    plural: "New Hires",
    primary: { name: "lk_fullname", label: "Full Name" },
    columns: [
      { name: "lk_personalemail", label: "Personal Email", type: "email", max: 200 },
      text("lk_jobtitle", "Job Title"),
      text("lk_department", "Department"),
      text("lk_location", "Location"),
      { name: "lk_startdate", label: "Start Date", type: "date" },
      text("lk_managername", "Manager Name"),
      { name: "lk_manageremail", label: "Manager Email", type: "email", max: 200 },
      { name: "lk_offerletter", label: "Offer Letter", type: "file" },
      memo("lk_letternote", "Letter Note"),
      choice("lk_planstatus", "Plan Status", "lk_planstatus", "Draft"),
      memo("lk_managercomment", "Manager Comment"),
      text("lk_workaccount", "Work Account"),
    ],
  },
  {
    name: "lk_standardtask",
    label: "Standard Task",
    plural: "Standard Tasks",
    primary: { name: "lk_title", label: "Title" },
    columns: [
      memo("lk_description", "Description"),
      choice("lk_owner", "Owner Role", "lk_owner"),
      { name: "lk_dueoffsetdays", label: "Due Offset Days", type: "number", min: -90, max: 365 },
      { name: "lk_order", label: "Order", type: "number", min: 0, max: 1000 },
    ],
  },
  {
    name: "lk_onboardingtask",
    label: "Onboarding Task",
    plural: "Onboarding Tasks",
    primary: { name: "lk_title", label: "Title" },
    columns: [
      memo("lk_description", "Description"),
      choice("lk_owner", "Owner Role", "lk_owner"),
      choice("lk_source", "Task Source", "lk_tasksource"),
      memo("lk_reason", "Reason"),
      { name: "lk_duedate", label: "Due Date", type: "date" },
      choice("lk_taskstatus", "Task Status", "lk_taskstatus", "Draft"),
      { name: "lk_order", label: "Order", type: "number", min: 0, max: 1000 },
    ],
  },
];

/** Each Onboarding Task belongs to one New Hire and is deleted with them. */
export const RELATIONSHIP = {
  name: "lk_newhire_onboardingtasks",
  from: "lk_newhire",
  to: "lk_onboardingtask",
  // The Web API uses this exact spelling when a task is linked to its New Hire.
  lookup: { name: "lk_NewHireId", label: "New Hire" },
};
