/**
 * Builds an Onboarding Plan: every Standard Task, then at most five Suggested Tasks.
 *
 * The model only proposes. This file decides what is accepted, who owns it and
 * when it is due, so a bad answer can never remove or change a Standard Task.
 */

export const OWNERS = ["HR", "IT", "Manager", "New Hire"] as const;
export type Owner = (typeof OWNERS)[number];

export const MAX_SUGGESTED = 5;
/** Suggested Tasks must fall between two weeks before the start date and 90 days after it. */
const MIN_OFFSET = -14;
const MAX_OFFSET = 90;
const MAX_TITLE = 100;
const MAX_TEXT = 400;

export interface StandardTask {
  title: string;
  description: string;
  owner: Owner;
  /** Days from the start date. Negative means before it. */
  dueOffsetDays: number;
}

export interface PlannedTask {
  order: number;
  title: string;
  description: string;
  owner: Owner;
  dueDate: string;
  source: "Standard" | "Suggested";
  reason: string;
}

export function buildPlan(
  standardTasks: StandardTask[],
  proposals: unknown[],
  startDate: string,
  today: string,
): PlannedTask[] {
  const accepted = acceptProposals(proposals, standardTasks);
  const toPlanned = (task: StandardTask, source: PlannedTask["source"], reason: string) => ({
    title: task.title,
    description: task.description,
    owner: task.owner,
    dueDate: dueDate(startDate, task.dueOffsetDays, today),
    source,
    reason,
  });
  return [
    ...standardTasks.map((task) => toPlanned(task, "Standard", "")),
    ...accepted.map((task) => toPlanned(task, "Suggested", task.reason)),
  ].map((task, index) => ({ order: index + 1, ...task }));
}

interface Proposal extends StandardTask {
  reason: string;
}

function acceptProposals(proposals: unknown[], standardTasks: StandardTask[]): Proposal[] {
  const takenTitles = standardTasks.map((task) => task.title);
  const accepted: Proposal[] = [];
  for (const candidate of proposals) {
    if (accepted.length === MAX_SUGGESTED) break;
    const proposal = checkProposal(candidate);
    if (!proposal || takenTitles.some((title) => sameTask(title, proposal.title))) continue;
    accepted.push(proposal);
    takenTitles.push(proposal.title);
  }
  return accepted;
}

function checkProposal(candidate: unknown): Proposal | undefined {
  if (typeof candidate !== "object" || candidate === null) return undefined;
  const { title, description, owner, dueOffsetDays, reason } = candidate as Record<string, unknown>;
  const text = (value: unknown, max: number) =>
    typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";

  const checked = { title: text(title, MAX_TITLE), description: text(description, MAX_TEXT), reason: text(reason, MAX_TEXT) };
  const knownOwner = OWNERS.find((known) => known === owner);
  // A suggestion without a reason can't be judged by the manager, so it is dropped.
  if (!checked.title || !checked.reason || !knownOwner) return undefined;
  if (typeof dueOffsetDays !== "number" || !Number.isInteger(dueOffsetDays)) return undefined;
  if (dueOffsetDays < MIN_OFFSET || dueOffsetDays > MAX_OFFSET) return undefined;
  return { ...checked, owner: knownOwner, dueOffsetDays };
}

const FILLER = new Set(["a", "an", "and", "the", "to", "of", "for", "in", "on", "with", "their", "your", "new", "hire"]);

function keywords(title: string): Set<string> {
  const words = title.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  return new Set(words.filter((word) => !FILLER.has(word)).map((word) => word.replace(/s$/, "")));
}

/** Two titles are the same task when most of their meaningful words match. */
export function sameTask(a: string, b: string): boolean {
  const left = keywords(a);
  const right = keywords(b);
  if (left.size === 0 || right.size === 0) return a.trim().toLowerCase() === b.trim().toLowerCase();
  const shared = [...left].filter((word) => right.has(word)).length;
  return shared / new Set([...left, ...right]).size >= 0.6;
}

const DAY = 86_400_000;

/**
 * Start date plus the offset, moved off weekends. Work due before the start
 * date moves back to Friday so it is still done in time; the rest moves to
 * Monday. A date that has already passed becomes the next working day.
 */
export function dueDate(startDate: string, offsetDays: number, today: string): string {
  let time = Date.parse(startDate) + offsetDays * DAY;
  const step = offsetDays < 0 ? -DAY : DAY;
  while (isWeekend(time)) time += step;
  if (time < Date.parse(today)) {
    time = Date.parse(today);
    while (isWeekend(time)) time += DAY;
  }
  return new Date(time).toISOString().slice(0, 10);
}

function isWeekend(time: number): boolean {
  const day = new Date(time).getUTCDay();
  return day === 0 || day === 6;
}
