import { describe, expect, it } from "vitest";
import { buildPlan, dueDate, sameTask, type StandardTask } from "../src/lib/plan";

const STANDARD: StandardTask[] = [
  { title: "Collect tax and payroll forms", description: "", owner: "HR", dueOffsetDays: -5 },
  { title: "Order a laptop", description: "", owner: "IT", dueOffsetDays: -10 },
];
const START = "2027-03-01"; // a Monday
const TODAY = "2027-01-11";

const proposal = (over: Record<string, unknown> = {}) => ({
  title: "Set up catalog editor access",
  description: "Access works.",
  owner: "IT",
  dueOffsetDays: 0,
  reason: "The job edits the catalog.",
  ...over,
});
const suggested = (proposals: unknown[]) =>
  buildPlan(STANDARD, proposals, START, TODAY).filter((task) => task.source === "Suggested");

describe("buildPlan", () => {
  it("keeps every Standard Task unchanged and first, whatever the model proposes", () => {
    const plan = buildPlan(STANDARD, [null, "junk", proposal(), proposal({ title: "Order a laptop" })], START, TODAY);
    expect(plan.slice(0, 2).map((task) => task.title)).toEqual(STANDARD.map((task) => task.title));
    expect(plan.map((task) => task.order)).toEqual([1, 2, 3]);
    expect(plan[2]).toMatchObject({ source: "Suggested", reason: "The job edits the catalog." });
  });

  it("accepts at most five Suggested Tasks", () => {
    const words = ["Alpha", "Bravo", "Charlie", "Delta", "Echo", "Foxtrot", "Golf"];
    expect(suggested(words.map((word) => proposal({ title: `${word} training` })))).toHaveLength(5);
  });

  it.each([
    ["an unknown owner", { owner: "Finance" }],
    ["no title", { title: "  " }],
    ["no reason", { reason: "" }],
    ["a due date too early", { dueOffsetDays: -15 }],
    ["a due date too late", { dueOffsetDays: 91 }],
    ["a due date that isn't a whole number", { dueOffsetDays: 1.5 }],
  ])("drops a suggestion with %s", (_, over) => expect(suggested([proposal(over)])).toEqual([]));

  it("drops repeats of Standard Tasks and of earlier suggestions", () => {
    const result = suggested([
      proposal({ title: "Order the laptop for new hire" }),
      proposal(),
      proposal({ title: "Set up access to the catalog editor" }),
    ]);
    expect(result.map((task) => task.title)).toEqual(["Set up catalog editor access"]);
  });
});

describe("sameTask", () => {
  it("keeps different tasks that share a word", () => {
    expect(sameTask("Order a laptop", "Order safety shoes")).toBe(false);
    expect(sameTask("Collect tax and payroll forms", "Collect the payroll and tax form")).toBe(true);
  });
});

describe("dueDate", () => {
  it.each([
    [0, "2027-03-01"],
    [5, "2027-03-08"], // Saturday moves to Monday
    [-1, "2027-02-26"], // Sunday before the start moves back to Friday
    [-14, "2027-02-15"],
  ])("offset %i", (offset, expected) => expect(dueDate(START, offset, TODAY)).toBe(expected));

  it("never gives a date that has passed", () => {
    expect(dueDate(START, -10, "2027-02-27")).toBe("2027-03-01"); // today is a Saturday
  });
});
