import type { HttpRequest, HttpResponseInit } from "@azure/functions";
import type { z } from "zod";

export const errorResponse = (status: number, code: string, message: string): HttpResponseInit => ({
  status,
  jsonBody: { error: { code, message } },
});

/** Checks the request body. The error names the fields, never their values. */
export async function readBody<T extends z.ZodType>(
  request: HttpRequest,
  schema: T,
): Promise<{ data: z.infer<T> } | { response: HttpResponseInit }> {
  const body = await request.json().catch(() => undefined);
  const result = schema.safeParse(body);
  if (result.success) return { data: result.data };
  const fields = [...new Set(result.error.issues.map((issue) => issue.path.join(".") || "body"))];
  return { response: errorResponse(400, "invalid_request", `Missing or invalid: ${fields.join(", ")}`) };
}

/** The error's kind, for logs. Messages can hold personal data, so they stay out. */
export const errorName = (error: unknown): string => {
  if (!(error instanceof Error)) return "unknown error";
  const { status, code } = error as { status?: unknown; code?: unknown };
  return [error.name, status, code].filter((part) => typeof part === "string" || typeof part === "number").join(" ");
};
