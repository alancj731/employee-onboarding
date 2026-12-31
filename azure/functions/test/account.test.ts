import { describe, expect, it, vi } from "vitest";
import { createWorkAccount, generatePassword, usernameFor } from "../src/lib/account";

const taken = () =>
  Response.json(
    { error: { code: "Request_BadRequest", message: "Another object with the same value for property userPrincipalName already exists." } },
    { status: 400 },
  );
const created = () => Response.json({ id: "1" }, { status: 201 });
const maria = { fullName: "Maria Lopez", jobTitle: "Digital Merchandiser", department: "E-commerce" };

function graphReplying(...replies: (() => Response)[]) {
  const last = replies[replies.length - 1]!;
  const fetch = vi.fn(async (_url: string, _init: RequestInit) => (replies.shift() ?? last)());
  const bodies = () => fetch.mock.calls.map(([, init]) => JSON.parse(init.body as string));
  const access = { domain: "larkfield.onmicrosoft.com", getToken: async () => "token", fetch: fetch as unknown as typeof globalThis.fetch };
  return { access, fetch, bodies };
}

describe("createWorkAccount", () => {
  it("creates a tagged account that must change its password", async () => {
    const graph = graphReplying(created);
    const account = await createWorkAccount(maria, graph.access);
    expect(account.username).toBe("maria.lopez@larkfield.onmicrosoft.com");
    const [url, init] = graph.fetch.mock.calls[0]!;
    expect([init.method, url]).toEqual(["POST", "https://graph.microsoft.com/v1.0/users"]);
    expect(graph.bodies()[0]).toMatchObject({
      displayName: "Maria Lopez",
      userPrincipalName: account.username,
      employeeType: "Onboarding demo",
      passwordProfile: { password: account.initialPassword, forceChangePasswordNextSignIn: true },
    });
  });

  it("only ever calls the create user address, so it can't give out roles or licences", async () => {
    const graph = graphReplying(taken, created);
    await createWorkAccount(maria, graph.access);
    expect(new Set(graph.fetch.mock.calls.map(([url]) => url))).toEqual(new Set(["https://graph.microsoft.com/v1.0/users"]));
    for (const body of graph.bodies()) expect(Object.keys(body).join()).not.toMatch(/role|licen/i);
  });

  it("adds a number while the username is taken", async () => {
    const graph = graphReplying(taken, taken, created);
    expect((await createWorkAccount(maria, graph.access)).username).toBe("maria.lopez3@larkfield.onmicrosoft.com");
  });

  it("gives up after 20 taken usernames", async () => {
    const graph = graphReplying(taken);
    await expect(createWorkAccount(maria, graph.access)).rejects.toThrow("No free username");
    expect(graph.fetch).toHaveBeenCalledTimes(20);
  });

  it("stops at once on any other refusal", async () => {
    const denied = () => Response.json({ error: { code: "Authorization_RequestDenied", message: "no" } }, { status: 403 });
    const graph = graphReplying(denied);
    await expect(createWorkAccount(maria, graph.access)).rejects.toThrow("403 Authorization_RequestDenied");
    expect(graph.fetch).toHaveBeenCalledTimes(1);
  });

  it.each(["larkfield.com", "onmicrosoft.com", "larkfield.onmicrosoft.com.evil.com", "x@y.onmicrosoft.com"])(
    "refuses the domain %s without calling Graph",
    async (domain) => {
      const graph = graphReplying(created);
      await expect(createWorkAccount(maria, { ...graph.access, domain })).rejects.toThrow("onmicrosoft.com");
      expect(graph.fetch).not.toHaveBeenCalled();
    },
  );
});

describe("usernameFor", () => {
  it.each([
    ["Maria Lopez", "maria.lopez"],
    ["María José López-Ruiz", "maria.lopezruiz"],
    ["Siobhán O'Brien", "siobhan.obrien"],
    ["Jürgen Groß", "jurgen.gross"],
    ["Prince", "prince"],
    ["李 小龍", "new.hire"],
  ])("%s becomes %s", (name, expected) => expect(usernameFor(name)).toBe(expected));
});

describe("generatePassword", () => {
  it("is 16 characters with every kind, safe in HTML, and different each time", () => {
    const passwords = Array.from({ length: 500 }, () => generatePassword());
    for (const password of passwords) {
      expect(password).toHaveLength(16);
      for (const kind of [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/]) expect(password).toMatch(kind);
      expect(password).not.toMatch(/[<>&"'\s]/);
    }
    expect(new Set(passwords).size).toBe(500);
  });
});
