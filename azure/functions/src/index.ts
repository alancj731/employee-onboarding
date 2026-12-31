import createDocumentClient from "@azure-rest/ai-document-intelligence";
import { app, type HttpHandler } from "@azure/functions";
import { DefaultAzureCredential, getBearerTokenProvider } from "@azure/identity";
import OpenAI from "openai";
import { createAccount } from "./functions/createAccount";
import { draftPlan } from "./functions/draftPlan";
import { readLetter } from "./functions/readLetter";
import { createAnalyzer } from "./lib/analyze";
import { createSuggester } from "./lib/suggest";

function setting(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing app setting: ${name}`);
  return value.replace(/\/$/, "");
}

// In Azure this is the Function App's managed identity, so there are no keys to store.
const credential = new DefaultAzureCredential();

const analyze = createAnalyzer(createDocumentClient(setting("DOCUMENT_INTELLIGENCE_ENDPOINT"), credential));

const suggest = createSuggester(
  new OpenAI({
    baseURL: `${setting("OPENAI_ENDPOINT")}/openai/v1`,
    apiKey: getBearerTokenProvider(credential, "https://cognitiveservices.azure.com/.default"),
    // Two tries of 40 seconds stay inside the two minutes Power Automate waits.
    timeout: 40_000,
    maxRetries: 1,
  }),
  setting("OPENAI_DEPLOYMENT"),
  process.env.OPENAI_MODEL_REASONS === "true" ? "low" : undefined,
);

const graph = {
  domain: setting("ACCOUNT_DOMAIN"),
  getToken: getBearerTokenProvider(credential, "https://graph.microsoft.com/.default"),
  fetch,
};

const post = (name: string, route: string, handler: HttpHandler) =>
  app.http(name, { methods: ["POST"], authLevel: "function", route, handler });

post("readLetter", "read-letter", readLetter(analyze));
post("draftPlan", "draft-plan", draftPlan(suggest));
post("createAccount", "create-account", createAccount(graph));
