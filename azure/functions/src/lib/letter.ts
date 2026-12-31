/**
 * Finds the New Hire's details in the text of an offer letter.
 *
 * This is ordinary code rather than a language model on purpose: the letter
 * holds a name and a salary, and neither may be sent to the model.
 * Anything not found is left empty for HR to type in.
 */

export interface LetterContent {
  /** Paragraphs and lines, in reading order. */
  lines: string[];
  /** Rows of any table in the letter, as cell texts. */
  rows: string[][];
}

export const DETAIL_FIELDS = [
  "fullName",
  "personalEmail",
  "jobTitle",
  "department",
  "location",
  "startDate",
  "managerName",
] as const;

export type DetailField = (typeof DETAIL_FIELDS)[number];
export type LetterDetails = Record<DetailField, string>;

export interface LetterResult {
  /** read: everything found. partial: some details missing. unreadable: nothing usable. */
  status: "read" | "partial" | "unreadable";
  details: LetterDetails;
  missing: DetailField[];
  /** A sentence the app can show to HR as it is. */
  message: string;
}

/** Most specific first: a signature block often has a "Name" and "Title" of its own. */
const LABELS: Record<DetailField, string[]> = {
  fullName: ["full name", "employee name", "candidate name", "employee", "name"],
  personalEmail: ["personal email", "email address", "contact email", "email"],
  jobTitle: ["job title", "position", "role", "title"],
  department: ["department", "team"],
  location: ["location", "work location", "office", "place of work"],
  startDate: ["start date", "first day", "starting date", "date of hire"],
  managerName: ["manager", "reports to", "reporting to", "line manager", "hiring manager"],
};

const FIELD_NAMES: Record<DetailField, string> = {
  fullName: "full name",
  personalEmail: "personal email",
  jobTitle: "job title",
  department: "department",
  location: "location",
  startDate: "start date",
  managerName: "manager",
};

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)+/i;
const NAME = String.raw`\p{Lu}[\p{L}'’-]+(?:\s+\p{Lu}[\p{L}'’.-]*){1,3}`;

const clean = (text: string) => text.replace(/\s+/g, " ").trim();
const labelKey = (text: string) => clean(text).replace(/\s*:$/, "").toLowerCase();

const MONTHS = [
  "january", "february", "march", "april", "may", "june",
  "july", "august", "september", "october", "november", "december",
];

/**
 * Returns the date as YYYY-MM-DD, or "" when it isn't a real, unambiguous date.
 * All-number dates such as 03/04/2027 are refused, because they mean different
 * days in different countries. HR types those in.
 */
export function parseDate(text: string): string {
  const iso = /\b(\d{4})-(\d{2})-(\d{2})\b/.exec(text);
  if (iso) return toIso(Number(iso[1]), Number(iso[2]), Number(iso[3]));

  const monthFirst = /\b([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\b/.exec(text);
  if (monthFirst) return toIso(Number(monthFirst[3]), month(monthFirst[1]!), Number(monthFirst[2]));

  const dayFirst = /\b(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3,9})\.?,?\s+(\d{4})\b/.exec(text);
  if (dayFirst) return toIso(Number(dayFirst[3]), month(dayFirst[2]!), Number(dayFirst[1]));

  return "";
}

function month(name: string): number {
  const wanted = name.toLowerCase();
  return MONTHS.findIndex((m) => m === wanted || m.slice(0, 3) === wanted) + 1;
}

function toIso(year: number, monthNumber: number, day: number): string {
  const date = new Date(Date.UTC(year, monthNumber - 1, day));
  const real =
    date.getUTCFullYear() === year && date.getUTCMonth() === monthNumber - 1 && date.getUTCDate() === day;
  return real ? date.toISOString().slice(0, 10) : "";
}

export function extractDetails(content: LetterContent): LetterResult {
  const labelled = collectLabelled(content);
  const text = clean(content.lines.join(" "));

  const fromLabel = (field: DetailField): string => {
    for (const label of LABELS[field]) {
      const value = labelled.get(label);
      if (value) return value;
    }
    return "";
  };
  const fromText = (pattern: RegExp): string => clean(pattern.exec(text)?.[1] ?? "");

  const details: LetterDetails = {
    fullName: fromLabel("fullName") || fromText(new RegExp(String.raw`\bDear\s+(${NAME})\s*[,:]`, "u")),
    // Only a labelled address is trusted: the first address in the text is often the company's own.
    personalEmail: EMAIL.exec(fromLabel("personalEmail"))?.[0] ?? "",
    jobTitle:
      fromLabel("jobTitle") ||
      fromText(/\b(?:position|role) of ([^.,;]+?)(?=\s+(?:in|at|with|based|starting|reporting)\b|[.,;])/i),
    department: fromLabel("department") || fromText(/\bin (?:the|our) ([\p{L}& ]{2,40}?) (?:department|team)\b/iu),
    location: fromLabel("location"),
    startDate:
      parseDate(fromLabel("startDate")) ||
      parseDate(fromText(/\b(?:start(?:ing)? (?:date|on|work)|first day|begin(?:ning)?)\b(.{0,60})/i)),
    managerName:
      fromLabel("managerName") ||
      fromText(new RegExp(String.raw`\breport(?:ing)?(?: directly)? to (?:your manager,? )?(${NAME})`, "u")),
  };

  const missing = DETAIL_FIELDS.filter((field) => !details[field]);
  return { status: statusOf(missing), details, missing, message: messageFor(missing) };
}

export function unreadable(): LetterResult {
  return extractDetails({ lines: [], rows: [] });
}

function statusOf(missing: DetailField[]): LetterResult["status"] {
  if (missing.length === 0) return "read";
  return missing.length === DETAIL_FIELDS.length ? "unreadable" : "partial";
}

function messageFor(missing: DetailField[]): string {
  if (missing.length === 0) return "All details were read from the letter. Please check them.";
  if (missing.length === DETAIL_FIELDS.length) {
    return "The letter could not be read. Please type in the details.";
  }
  return `Not found in the letter: ${missing.map((field) => FIELD_NAMES[field]).join(", ")}. Please type in the rest.`;
}

/** Collects label and value pairs from two-column table rows and "Label: value" lines. */
function collectLabelled({ lines, rows }: LetterContent): Map<string, string> {
  const pairs = new Map<string, string>();
  const add = (label: string, value: string) => {
    const key = labelKey(label);
    if (key && clean(value) && !pairs.has(key)) pairs.set(key, clean(value));
  };
  for (const row of rows) if (row.length === 2) add(row[0]!, row[1]!);
  for (const line of lines) {
    const match = /^([^:]{2,30}):\s*(.+)$/.exec(clean(line));
    if (match) add(match[1]!, match[2]!);
  }
  return pairs;
}
