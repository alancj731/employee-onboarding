import type { HttpRequest, InvocationContext } from "@azure/functions";
import { vi } from "vitest";

export const requestWith = (body: unknown) =>
  ({ json: async () => (typeof body === "string" ? JSON.parse(body) : body) }) as unknown as HttpRequest;

/** A function context that keeps every log line, so tests can check what was logged. */
export function fakeContext() {
  const lines: string[] = [];
  const write = vi.fn((...parts: unknown[]) => void lines.push(parts.join(" ")));
  return { context: { log: write, warn: write, error: write } as unknown as InvocationContext, lines };
}
