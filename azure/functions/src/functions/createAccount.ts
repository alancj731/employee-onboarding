import type { HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { z } from "zod";
import { AccountError, createWorkAccount, type GraphAccess } from "../lib/account";
import { errorName, errorResponse, readBody } from "../lib/http";

const Body = z.object({
  fullName: z.string().trim().min(1).max(200),
  jobTitle: z.string().trim().max(128).default(""),
  department: z.string().trim().max(64).default(""),
});

/**
 * POST /api/create-account
 *
 * Called by the approval flow only. The password is returned once and never
 * logged. The flow hides it with secure inputs and outputs.
 */
export const createAccount =
  (graph: GraphAccess) =>
  async (request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> => {
    const body = await readBody(request, Body);
    if ("response" in body) return body.response;
    try {
      const account = await createWorkAccount(body.data, graph);
      context.log("Work Account created");
      return { status: 201, headers: { "Cache-Control": "no-store" }, jsonBody: account };
    } catch (error) {
      // AccountError messages are written here and hold no personal data.
      const reason = error instanceof AccountError ? error.message : errorName(error);
      context.error(`Work Account not created: ${reason}`);
      return errorResponse(502, "account_not_created", reason);
    }
  };
