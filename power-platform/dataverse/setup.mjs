#!/usr/bin/env node
/**
 * Creates the Dataverse tables and fills in HR's Standard Tasks.
 * Safe to run again: anything that already exists is skipped.
 *
 *   node setup.mjs https://yourorg.crm.dynamics.com
 *   node setup.mjs https://yourorg.crm.dynamics.com --my-plan
 *
 * --my-plan also adds a sample Onboarding Plan in your own name, so the
 * assistant has something to answer when you test it.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { choiceBody, columnBody, relationshipBody, tableBody } from "./metadata.mjs";
import { CHOICES, PREFIX, PUBLISHER, RELATIONSHIP, SOLUTION, TABLES, valueOf } from "./tables.mjs";

const standardTasks = JSON.parse(readFileSync(new URL("./standard-tasks.json", import.meta.url), "utf8"));
const az = (...args) => execFileSync("az", [...args, "--output", "tsv"], { encoding: "utf8" }).trim();

/** A small Dataverse Web API client. */
export function connect(environmentUrl, token, fetchImpl = fetch) {
  const call = async (method, path, body, headers = {}) => {
    const response = await fetchImpl(`${environmentUrl}/api/data/v9.2/${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
        "Content-Type": "application/json; charset=utf-8",
        "OData-MaxVersion": "4.0",
        "OData-Version": "4.0",
        ...headers,
      },
      body: body && JSON.stringify(body),
    });
    if (method === "GET" && response.status === 404) return undefined;
    const text = await response.text();
    if (!response.ok) {
      let reason = text.slice(0, 300);
      try {
        reason = JSON.parse(text).error.message;
      } catch {}
      throw new Error(`${method} ${path.split("?")[0]} failed (${response.status}): ${reason}`);
    }
    return text ? JSON.parse(text) : undefined;
  };
  return {
    get: (path) => call("GET", path),
    // Metadata goes into our solution, so it can be exported as one package.
    define: (path, body) => call("POST", path, body, { "MSCRM.SolutionUniqueName": SOLUTION.uniquename }),
    add: (path, body) => call("POST", path, body, { Prefer: "return=representation" }),
    run: (path) => call("POST", path, {}),
  };
}

const firstRow = async (api, path) => (await api.get(path))?.value[0];

async function step(name, find, create) {
  const existing = await find();
  if (!existing) await create();
  console.log(`${existing ? "exists " : "created"}  ${name}`);
}

export async function createTables(api) {
  const findPublisher = () =>
    firstRow(api, `publishers?$select=publisherid&$filter=uniquename eq '${PUBLISHER.uniquename}'`);
  await step("publisher", findPublisher, () =>
    api.add("publishers", {
      uniquename: PUBLISHER.uniquename,
      friendlyname: PUBLISHER.friendlyname,
      customizationprefix: PREFIX,
      customizationoptionvalueprefix: PUBLISHER.optionPrefix,
    }),
  );
  await step(
    `solution ${SOLUTION.friendlyname}`,
    () => firstRow(api, `solutions?$select=solutionid&$filter=uniquename eq '${SOLUTION.uniquename}'`),
    async () =>
      api.add("solutions", {
        ...SOLUTION,
        version: "1.0.0.0",
        "publisherid@odata.bind": `/publishers(${(await findPublisher()).publisherid})`,
      }),
  );

  const choiceIds = {};
  for (const name of Object.keys(CHOICES)) {
    const find = () => api.get(`GlobalOptionSetDefinitions(Name='${name}')?$select=MetadataId`);
    await step(`choice ${CHOICES[name].label}`, find, () => api.define("GlobalOptionSetDefinitions", choiceBody(name)));
    choiceIds[name] = (await find()).MetadataId;
  }

  for (const table of TABLES) {
    const path = `EntityDefinitions(LogicalName='${table.name}')`;
    await step(`table ${table.label}`, () => api.get(`${path}?$select=MetadataId`), () =>
      api.define("EntityDefinitions", tableBody(table)),
    );
    for (const column of table.columns) {
      await step(
        `  ${table.label}: ${column.label}`,
        () => api.get(`${path}/Attributes(LogicalName='${column.name}')?$select=MetadataId`),
        () => api.define(`${path}/Attributes`, columnBody(column, choiceIds)),
      );
    }
  }
  await step(
    "link from Onboarding Task to New Hire",
    () => api.get(`RelationshipDefinitions(SchemaName='${RELATIONSHIP.name}')?$select=MetadataId`),
    () => api.define("RelationshipDefinitions", relationshipBody(RELATIONSHIP)),
  );
  await api.run("PublishAllXml");
  console.log("published");
}

const entitySet = async (api, table) =>
  (await api.get(`EntityDefinitions(LogicalName='${table}')?$select=EntitySetName`)).EntitySetName;

export async function addStandardTasks(api) {
  const rows = await entitySet(api, "lk_standardtask");
  if (await firstRow(api, `${rows}?$select=lk_title&$top=1`)) {
    console.log("exists   Standard Tasks (left as they are)");
    return;
  }
  for (const [index, task] of standardTasks.entries()) {
    await api.add(rows, {
      lk_title: task.title,
      lk_description: task.description,
      lk_owner: valueOf("lk_owner", task.owner),
      lk_dueoffsetdays: task.dueOffsetDays,
      lk_order: (index + 1) * 10,
    });
  }
  console.log(`created  ${standardTasks.length} Standard Tasks`);
}

export async function addMyPlan(api, me, today = new Date()) {
  const newHires = await entitySet(api, "lk_newhire");
  const tasks = await entitySet(api, "lk_onboardingtask");
  const account = me.username.replaceAll("'", "''");
  if (await firstRow(api, `${newHires}?$select=lk_fullname&$filter=lk_workaccount eq '${encodeURIComponent(account)}'`)) {
    console.log("exists   your sample plan");
    return;
  }
  const dayFromNow = (days) => new Date(today.getTime() + days * 86_400_000).toISOString().slice(0, 10);
  const newHire = await api.add(newHires, {
    lk_fullname: me.name,
    lk_jobtitle: "Catalog Assistant",
    lk_department: "E-commerce",
    lk_location: "Chicago",
    lk_startdate: dayFromNow(0),
    lk_workaccount: me.username,
    lk_planstatus: valueOf("lk_planstatus", "In progress"),
  });
  for (const [index, task] of standardTasks.entries()) {
    await api.add(tasks, {
      lk_title: task.title,
      lk_description: task.description,
      lk_owner: valueOf("lk_owner", task.owner),
      lk_source: valueOf("lk_tasksource", "Standard"),
      lk_duedate: dayFromNow(Math.max(task.dueOffsetDays, 0)),
      lk_taskstatus: valueOf("lk_taskstatus", task.dueOffsetDays <= 0 ? "Done" : "Open"),
      lk_order: index + 1,
      [`${RELATIONSHIP.lookup.name}@odata.bind`]: `/${newHires}(${newHire.lk_newhireid})`,
    });
  }
  console.log("created  a sample plan in your name");
}

async function main([url, option]) {
  const environmentUrl = url?.replace(/\/+$/, "");
  if (!/^https:\/\/[a-z0-9-]+\.crm\d*\.dynamics\.com$/i.test(environmentUrl ?? "")) {
    throw new Error("Give your environment's address, such as https://yourorg.crm.dynamics.com");
  }
  if (option && option !== "--my-plan") throw new Error(`Unknown option ${option}`);

  const api = connect(environmentUrl, az("account", "get-access-token", "--resource", environmentUrl, "--query", "accessToken"));
  await createTables(api);
  await addStandardTasks(api);
  if (option) {
    const read = (field) => az("ad", "signed-in-user", "show", "--query", field);
    await addMyPlan(api, { username: read("userPrincipalName"), name: read("displayName") });
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(`Stopped: ${error.message}`);
    process.exit(1);
  });
}
