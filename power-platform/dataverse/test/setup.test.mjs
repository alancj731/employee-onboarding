/** Runs the setup against a small stand-in for Dataverse, to check the requests and that a second run changes nothing. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { addMyPlan, addStandardTasks, connect, createTables } from "../setup.mjs";
import { TABLES, valueOf } from "../tables.mjs";

function fakeDataverse() {
  const definitions = new Map();
  const rows = {};
  const posts = [];
  const reply = (body, status = 200) => new Response(body === undefined ? null : JSON.stringify(body), { status });

  const fetchImpl = async (url, { method, body, headers }) => {
    const path = decodeURIComponent(new URL(url).pathname.replace("/api/data/v9.2/", ""));
    const filter = new URL(url).searchParams.get("$filter");
    if (method === "GET") {
      if (/^(Entity|GlobalOptionSet|Relationship)/.test(path)) {
        const found = definitions.get(path.toLowerCase());
        return found ? reply(found) : reply({ error: { message: "not found" } }, 404);
      }
      const [, column, value] = /^(\w+) eq '(.*)'$/.exec(filter ?? "") ?? [];
      return reply({ value: (rows[path] ?? []).filter((row) => !column || row[column] === value.replaceAll("''", "'")) });
    }
    const data = JSON.parse(body);
    posts.push({ path, data, headers });
    const id = `id-${posts.length}`;
    const define = (key, extra = {}) => {
      assert.ok(!definitions.has(key.toLowerCase()), `${key} created twice`);
      definitions.set(key.toLowerCase(), { MetadataId: id, ...extra });
    };
    if (path === "PublishAllXml") return reply(undefined, 204);
    if (path === "GlobalOptionSetDefinitions") define(`${path}(Name='${data.Name}')`);
    else if (path === "EntityDefinitions") define(`${path}(LogicalName='${data.SchemaName}')`, { EntitySetName: `${data.SchemaName}s` });
    else if (path === "RelationshipDefinitions") define(`${path}(SchemaName='${data.SchemaName}')`);
    else if (path.endsWith("/Attributes")) define(`${path}(LogicalName='${data.SchemaName}')`);
    else {
      const row = { ...data, [`${path.replace(/s$/, "")}id`]: id };
      (rows[path] ??= []).push(row);
      return reply(row, 201);
    }
    return reply(undefined, 204);
  };
  return { api: connect("https://demo.crm.dynamics.com", "token", fetchImpl), posts, rows };
}

const run = async ({ api }) => {
  await createTables(api);
  await addStandardTasks(api);
  await addMyPlan(api, { username: "alex.o'neil@demo.onmicrosoft.com", name: "Alex O'Neil" }, new Date("2027-01-11"));
};

test("creates every table, column and Standard Task inside the solution", async () => {
  const dataverse = fakeDataverse();
  await run(dataverse);
  const columns = dataverse.posts.filter((post) => post.path.endsWith("/Attributes"));
  assert.equal(columns.length, TABLES.flatMap((table) => table.columns).length);
  for (const post of columns) assert.equal(post.headers["MSCRM.SolutionUniqueName"], "EmployeeOnboarding");
  assert.equal(dataverse.rows.lk_standardtasks.length, 10);
});

test("the sample plan is linked to the person and has open New Hire tasks", async () => {
  const dataverse = fakeDataverse();
  await run(dataverse);
  const [person] = dataverse.rows.lk_newhires;
  const tasks = dataverse.rows.lk_onboardingtasks;
  assert.ok(tasks.every((task) => task["lk_NewHireId@odata.bind"] === `/lk_newhires(${person.lk_newhireid})`));
  const open = tasks.filter(
    (task) => task.lk_owner === valueOf("lk_owner", "New Hire") && task.lk_taskstatus === valueOf("lk_taskstatus", "Open"),
  );
  assert.deepEqual(open.map((task) => task.lk_title), [
    "Read and accept the employee handbook",
    "Complete security awareness training",
  ]);
});

test("a second run only publishes", async () => {
  const dataverse = fakeDataverse();
  await run(dataverse);
  const before = dataverse.posts.length;
  await run(dataverse);
  assert.deepEqual(dataverse.posts.slice(before).map((post) => post.path), ["PublishAllXml"]);
});

test("an error names the request and Dataverse's reason", async () => {
  const api = connect("https://demo.crm.dynamics.com", "token", async () =>
    Response.json({ error: { message: "You need the System Customizer role" } }, { status: 403 }),
  );
  await assert.rejects(createTables(api), /GET publishers failed \(403\): You need the System Customizer role/);
});
