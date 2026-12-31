import { randomInt } from "node:crypto";

/**
 * Creates Work Accounts through Microsoft Graph.
 *
 * The app only holds the User.Create permission: it can't read, change or
 * delete users, or give anyone a role. The remaining limits are here.
 */

/** Marks accounts made by this demo, so the cleanup script finds only those. */
export const DEMO_TAG = "Onboarding demo";
const MAX_ATTEMPTS = 20;
const GRAPH_USERS = "https://graph.microsoft.com/v1.0/users";

export interface AccountRequest {
  fullName: string;
  jobTitle: string;
  department: string;
}

export interface WorkAccount {
  username: string;
  initialPassword: string;
}

export interface GraphAccess {
  domain: string;
  getToken: () => Promise<string>;
  fetch: typeof fetch;
}

export class AccountError extends Error {}

export async function createWorkAccount(request: AccountRequest, graph: GraphAccess): Promise<WorkAccount> {
  assertDemoDomain(graph.domain);
  const base = usernameFor(request.fullName);
  const initialPassword = generatePassword();
  const token = await graph.getToken();

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const alias = attempt === 1 ? base : `${base}${attempt}`;
    const username = `${alias}@${graph.domain}`;
    // Not retried on a timeout: the account may exist by then, and a second
    // request would create another one.
    const response = await graph.fetch(GRAPH_USERS, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        accountEnabled: true,
        displayName: request.fullName,
        mailNickname: alias,
        userPrincipalName: username,
        jobTitle: request.jobTitle || undefined,
        department: request.department || undefined,
        employeeType: DEMO_TAG,
        passwordProfile: { password: initialPassword, forceChangePasswordNextSignIn: true },
      }),
      signal: AbortSignal.timeout(30_000),
    });
    if (response.status === 201) return { username, initialPassword };

    const problem = await readProblem(response);
    if (!isUsernameTaken(response.status, problem)) {
      throw new AccountError(`Microsoft Graph refused the account (${response.status} ${problem.code})`);
    }
  }
  throw new AccountError(`No free username found after ${MAX_ATTEMPTS} attempts`);
}

function assertDemoDomain(domain: string): void {
  if (!/^[a-z0-9-]+\.onmicrosoft\.com$/i.test(domain)) {
    throw new AccountError("ACCOUNT_DOMAIN must be an onmicrosoft.com domain");
  }
}

interface GraphProblem {
  code: string;
  message: string;
  details: { code?: string; target?: string }[];
}

async function readProblem(response: Response): Promise<GraphProblem> {
  const body = (await response.json().catch(() => ({}))) as { error?: Partial<GraphProblem> };
  return {
    code: body.error?.code ?? "unknown",
    message: body.error?.message ?? "",
    details: body.error?.details ?? [],
  };
}

function isUsernameTaken(status: number, problem: GraphProblem): boolean {
  if (status !== 400 && status !== 409) return false;
  return (
    problem.details.some((detail) => detail.code === "ObjectConflict") ||
    /another object with the same value/i.test(problem.message)
  );
}

/** "María López-Ruiz" becomes maria.lopezruiz. Graph doesn't accept accents. */
export function usernameFor(fullName: string): string {
  const words = fullName
    .normalize("NFKD")
    .toLowerCase()
    .replace(/ß/g, "ss")
    .replace(/ø/g, "o")
    .replace(/ł/g, "l")
    .replace(/æ/g, "ae")
    .split(/\s+/)
    .map((word) => word.replace(/[^a-z0-9]/g, ""))
    .filter(Boolean);
  const first = words[0];
  const last = words.length > 1 ? words[words.length - 1] : undefined;
  // Names in other scripts leave nothing to build from. HR sees the result in the app.
  if (!first) return "new.hire";
  return [first, last].filter(Boolean).map((word) => word!.slice(0, 25)).join(".");
}

const LOWER = "abcdefghjkmnpqrstuvwxyz";
const UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const DIGITS = "23456789";
// No < > & or quotes: the password is sent in an HTML email.
const SYMBOLS = "!@#$%*-_=+?";

/** 16 random characters with every kind present, without look-alikes such as l and 1. */
export function generatePassword(length = 16): string {
  const pick = (set: string) => set[randomInt(set.length)]!;
  const characters = [pick(LOWER), pick(UPPER), pick(DIGITS), pick(SYMBOLS)];
  while (characters.length < length) characters.push(pick(LOWER + UPPER + DIGITS + SYMBOLS));
  for (let i = characters.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [characters[i], characters[j]] = [characters[j]!, characters[i]!];
  }
  return characters.join("");
}
