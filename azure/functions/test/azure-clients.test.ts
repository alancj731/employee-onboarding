/** Runs the real Azure and OpenAI client libraries against made-up replies, to check what goes over the wire. */
import { createHttpHeaders } from "@azure/core-rest-pipeline";
import createDocumentClient from "@azure-rest/ai-document-intelligence";
import OpenAI from "openai";
import { describe, expect, it } from "vitest";
import { createAnalyzer } from "../src/lib/analyze";
import { createSuggester } from "../src/lib/suggest";

describe("Document Intelligence", () => {
  const clientReplying = (final: unknown) => {
    const calls: { method: string; url: string; body: unknown }[] = [];
    const client = createDocumentClient("https://letters.example", { key: "test" }, {
      httpClient: {
        sendRequest: async (request) => {
          calls.push({ method: request.method, url: request.url, body: request.body });
          return request.method === "POST"
            ? { request, status: 202, headers: createHttpHeaders({ "operation-location": "https://letters.example/documentintelligence/documentModels/prebuilt-layout/analyzeResults/1?api-version=2024-11-30" }) }
            : { request, status: 200, headers: createHttpHeaders({ "content-type": "application/json" }), bodyAsText: JSON.stringify(final) };
        },
      },
    });
    return { client, calls };
  };

  it("sends the PDF to the layout model and returns its lines and table rows", async () => {
    const { client, calls } = clientReplying({
      status: "succeeded",
      analyzeResult: {
        paragraphs: [{ content: "Dear Maria Lopez," }],
        tables: [{ rowCount: 1, columnCount: 2, cells: [{ rowIndex: 0, columnIndex: 0, content: "Location" }, { rowIndex: 0, columnIndex: 1, content: "Chicago" }] }],
      },
    });
    const content = await createAnalyzer(client)(Buffer.from("%PDF-test"));
    expect(content).toEqual({ lines: ["Dear Maria Lopez,"], rows: [["Location", "Chicago"]] });
    expect(calls[0]!.url).toContain("/documentModels/prebuilt-layout:analyze");
    expect(String(calls[0]!.body)).toContain(Buffer.from("%PDF-test").toString("base64"));
  });

  it("fails when the service could not read the document", async () => {
    const { client } = clientReplying({ status: "failed", error: { code: "InvalidContent", message: "x" } });
    await expect(createAnalyzer(client)(Buffer.from("%PDF-test"))).rejects.toThrow();
  });
});

describe("Azure OpenAI", () => {
  const suggesterReplying = (content: string, reasoningEffort?: "low") => {
    const requests: any[] = [];
    const client = new OpenAI({
      baseURL: "https://model.example/openai/v1",
      apiKey: "test",
      maxRetries: 0,
      fetch: async (_url, init) => {
        requests.push(JSON.parse(init!.body as string));
        return Response.json({ choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content } }] });
      },
    });
    return { suggest: createSuggester(client, "plan-model", reasoningEffort), requests };
  };
  const job = { jobTitle: "Digital Merchandiser", department: "E-commerce", location: "Chicago", startDate: "2027-03-01" };

  it("sends only the job and the Standard Tasks, even if the object holds more", async () => {
    const { suggest, requests } = suggesterReplying('{"tasks":[]}');
    await suggest({ ...job, fullName: "Maria Lopez", salary: 64000 } as typeof job, []);
    expect(JSON.stringify(requests[0])).not.toMatch(/Maria|64000/);
    expect(JSON.parse(requests[0].messages[1].content)).toEqual({
      job: { title: "Digital Merchandiser", department: "E-commerce", location: "Chicago", startDate: "2027-03-01" },
      standardTasks: [],
    });
    expect(requests[0].response_format).toMatchObject({ type: "json_schema", json_schema: { strict: true } });
  });

  it("sends the reasoning setting only to models that accept it", async () => {
    const plain = suggesterReplying('{"tasks":[]}');
    await plain.suggest(job, []);
    expect(plain.requests[0]).not.toHaveProperty("reasoning_effort");
    const reasoning = suggesterReplying('{"tasks":[]}', "low");
    await reasoning.suggest(job, []);
    expect(reasoning.requests[0].reasoning_effort).toBe("low");
  });

  it("fails on an answer in the wrong shape, so the plan falls back to Standard Tasks", async () => {
    await expect(suggesterReplying('{"tasks":"none"}').suggest(job, [])).rejects.toThrow();
  });
});
