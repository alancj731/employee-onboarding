import type { HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { z } from "zod";
import { errorName, readBody } from "../lib/http";
import { buildPlan, OWNERS } from "../lib/plan";
import type { SuggestTasks } from "../lib/suggest";

/** zod drops fields that aren't listed, so a name or salary sent by mistake goes no further. */
const Body = z.object({
  jobTitle: z.string().trim().min(1).max(200),
  department: z.string().trim().max(200).default(""),
  location: z.string().trim().max(200).default(""),
  startDate: z.iso.date(),
  standardTasks: z
    .array(
      z.object({
        title: z.string().trim().min(1),
        description: z.string().nullish().transform((text) => text ?? ""),
        owner: z.enum(OWNERS),
        dueOffsetDays: z.number().int(),
      }),
    )
    .min(1),
});

/**
 * POST /api/draft-plan
 *
 * If the model fails, the plan still comes back with every Standard Task.
 */
export const draftPlan =
  (suggest: SuggestTasks, today = () => new Date().toISOString().slice(0, 10)) =>
  async (request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> => {
    const body = await readBody(request, Body);
    if ("response" in body) return body.response;
    const { standardTasks, ...job } = body.data;

    let proposals: unknown[] = [];
    let suggestions: "included" | "unavailable" = "included";
    try {
      proposals = await suggest(job, standardTasks);
    } catch (error) {
      suggestions = "unavailable";
      context.error(`No Suggested Tasks: ${errorName(error)}`);
    }

    const tasks = buildPlan(standardTasks, proposals, job.startDate, today());
    context.log(`Plan: ${standardTasks.length} standard, ${tasks.length - standardTasks.length} suggested`);
    return { jsonBody: { suggestions, tasks } };
  };
