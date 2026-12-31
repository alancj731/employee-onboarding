import type { HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { z } from "zod";
import type { AnalyzeLetter } from "../lib/analyze";
import { errorName, readBody } from "../lib/http";
import { extractDetails, unreadable } from "../lib/letter";
import { decodePdf } from "../lib/pdf";

const Body = z.object({ fileContent: z.string().min(1) });

/**
 * POST /api/read-letter
 *
 * An unreadable letter is a normal answer, not an error: HR carries on by
 * typing the details. The salary is never returned.
 */
export const readLetter =
  (analyze: AnalyzeLetter) =>
  async (request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> => {
    const body = await readBody(request, Body);
    if ("response" in body) return body.response;

    const pdf = decodePdf(body.data.fileContent);
    if (!pdf) {
      context.warn("The uploaded file is not a PDF of 4 MB or less");
      return { jsonBody: unreadable() };
    }
    try {
      const result = extractDetails(await analyze(pdf));
      context.log(`Letter: ${result.status}, ${result.missing.length} details missing`);
      return { jsonBody: result };
    } catch (error) {
      context.error(`Letter could not be read: ${errorName(error)}`);
      return { jsonBody: unreadable() };
    }
  };
