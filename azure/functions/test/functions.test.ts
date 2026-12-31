import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { createAccount } from "../src/functions/createAccount";
import { draftPlan } from "../src/functions/draftPlan";
import { readLetter } from "../src/functions/readLetter";
import { fakeContext, requestWith } from "./helpers";

const pdf = readFileSync(new URL("../../../samples/offer-letters/maria-lopez.pdf", import.meta.url));

describe("read-letter", () => {
  const content = { lines: ["Dear Maria Lopez,"], rows: [["Job title", "Digital Merchandiser"]] };

  it("accepts a PDF encoded once or twice", async () => {
    const analyze = vi.fn(async (_pdf: Buffer) => content);
    const once = pdf.toString("base64");
    for (const fileContent of [once, Buffer.from(once).toString("base64")]) {
      const response = await readLetter(analyze)(requestWith({ fileContent }), fakeContext().context);
      expect(response.jsonBody).toMatchObject({ status: "partial", details: { fullName: "Maria Lopez" } });
    }
    for (const [received] of analyze.mock.calls) expect(received.equals(pdf)).toBe(true);
  });

  it("answers 'unreadable' for a file that isn't a PDF, without calling Azure", async () => {
    const analyze = vi.fn(async () => content);
    const fileContent = Buffer.from("not a pdf").toString("base64");
    const response = await readLetter(analyze)(requestWith({ fileContent }), fakeContext().context);
    expect(response.jsonBody.status).toBe("unreadable");
    expect(analyze).not.toHaveBeenCalled();
  });

  it("answers 'unreadable' when the service fails", async () => {
    const response = await readLetter(async () => Promise.reject(new Error("down")))(
      requestWith({ fileContent: pdf.toString("base64") }),
      fakeContext().context,
    );
    expect(response.jsonBody.status).toBe("unreadable");
  });
});

describe("draft-plan", () => {
  const body = {
    jobTitle: "Digital Merchandiser",
    department: "E-commerce",
    location: "Chicago",
    startDate: "2027-03-01",
    standardTasks: [{ title: "Order a laptop", description: null, owner: "IT", dueOffsetDays: -10 }],
  };
  const today = () => "2027-01-11";

  it("does not pass on a name or salary sent by mistake", async () => {
    const suggest = vi.fn(async () => []);
    const request = requestWith({ ...body, fullName: "Maria Lopez", salary: 64000 });
    await draftPlan(suggest, today)(request, fakeContext().context);
    expect(JSON.stringify(suggest.mock.calls)).not.toMatch(/Maria|64000/);
  });

  it("returns the Standard Tasks when the model is down", async () => {
    const response = await draftPlan(() => Promise.reject(new Error("down")), today)(requestWith(body), fakeContext().context);
    expect(response.jsonBody).toMatchObject({ suggestions: "unavailable", tasks: [{ title: "Order a laptop", source: "Standard" }] });
  });

  it("names the invalid fields", async () => {
    const response = await draftPlan(async () => [], today)(requestWith({ ...body, startDate: "03/01/2027" }), fakeContext().context);
    expect(response).toMatchObject({ status: 400, jsonBody: { error: { message: "Missing or invalid: startDate" } } });
  });
});

describe("create-account", () => {
  const graph = (reply: () => Response) => ({
    domain: "larkfield.onmicrosoft.com",
    getToken: async () => "secret-token",
    fetch: (async () => reply()) as typeof fetch,
  });

  it("returns the password once and never logs it", async () => {
    const { context, lines } = fakeContext();
    const response = await createAccount(graph(() => Response.json({}, { status: 201 })))(requestWith({ fullName: "Maria Lopez" }), context);
    expect(response.status).toBe(201);
    expect(lines.join("\n")).not.toContain(response.jsonBody.initialPassword);
    expect(lines.join("\n")).not.toMatch(/maria|secret-token/i);
  });

  it("answers with an error status when Graph refuses, so the flow takes its failure path", async () => {
    const refused = () => Response.json({ error: { code: "Authorization_RequestDenied", message: "x" } }, { status: 403 });
    const response = await createAccount(graph(refused))(requestWith({ fullName: "Maria Lopez" }), fakeContext().context);
    expect(response).toMatchObject({ status: 502, jsonBody: { error: { code: "account_not_created" } } });
  });
});
