import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { BankSyncStatus } from "@/lib/bank-sync/dto";

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => "en-CA",
}));
vi.mock("@/components/ui/DatePicker", () => ({
  DatePicker: ({ value }: { value: string }) => <output>{value}</output>,
}));
import { BanksCard } from "./BanksCard";

let container: HTMLDivElement, root: ReturnType<typeof createRoot>;
let status: BankSyncStatus;
let reconnectFails = false;
let requests: { path: string; method: string; body: unknown }[];
let plaid: {
  onSuccess(token: string): void;
  onExit(error: unknown, metadata: { link_session_id: string }): void;
} & Record<string, unknown>;
const open = vi.fn();

const bank = (over: Partial<BankSyncStatus["connections"][number]> = {}) => ({
  id: "c1",
  institutionName: "Example Bank",
  status: "active" as const,
  startDate: "2026-12-24",
  accounts: [{ id: "a1", name: "Chequing", mask: "1234" }],
  ...over,
});

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  requests = [];
  reconnectFails = false;
  status = { enabled: true, connections: [] };
  open.mockClear();
  window.Plaid = {
    create: (options) => {
      plaid = options as never;
      return { open, destroy: vi.fn() };
    },
  };
  vi.stubGlobal("fetch", async (input: string, init: RequestInit = {}) => {
    const path = input.replace("/api/bank-sync", "");
    const method = init.method ?? "GET";
    requests.push({ path, method, body: init.body && JSON.parse(String(init.body)) });
    if (path === "/link-token") return Response.json({ linkToken: "link" });
    if (path === "/connections/c1/reconnect") {
      if (method === "POST") return Response.json({ linkToken: "again" });
      if (reconnectFails) return Response.json({}, { status: 502 });
      status = { ...status, connections: [bank()] };
    }
    if (path === "/connections")
      status = { enabled: true, connections: [bank({ status: "choosing", accounts: [] })] };
    if (path === "/connections/c1/accounts" && method === "GET")
      return Response.json({
        accounts: [
          { id: "p1", name: "Chequing", mask: "1234", unavailable: null },
          { id: "p2", name: "US savings", mask: "9999", unavailable: "currency" },
          { id: "p3", name: "Visa", mask: "5678", unavailable: "connected" },
        ],
        today: "2026-12-24",
        earliest: "2026-09-25",
        latest: "2027-03-24",
      });
    if (path === "/connections/c1/accounts") status = { enabled: true, connections: [bank()] };
    if (path === "/connections/c1") status = { enabled: status.enabled, connections: [] };
    return Response.json(path === "" ? status : { ok: true });
  });
  container = document.body.appendChild(document.createElement("div"));
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  delete window.Plaid;
  localStorage.clear();
  window.history.replaceState(null, "", "/");
  vi.unstubAllGlobals();
});

const render = () => act(async () => root.render(<BanksCard />));
const button = (text: string) =>
  [...document.querySelectorAll("button")].filter((b) => b.textContent === text).at(-1);
const click = (text: string) => act(async () => button(text)!.click());

it("shows nothing to people without the feature", async () => {
  status = { enabled: false, connections: [] };
  await render();
  expect(container.textContent).toBe("");
});

it("offers only disconnecting once the feature is switched off", async () => {
  status = { enabled: false, connections: [bank(), bank({ id: "c2", status: "choosing" })] };
  await render();
  expect(container.textContent).toContain("paused");
  expect(button("disconnect")).toBeDefined();
  expect(button("connectAnother") ?? button("save")).toBeUndefined();
});

it("connects a bank, then saves the accounts that can sync", async () => {
  await render();
  await click("connect");
  expect(requests.some((r) => r.path === "/link-token")).toBe(false);
  await click("consentContinue");
  expect(open).toHaveBeenCalledOnce();
  await act(async () => plaid.onSuccess("public"));
  expect(requests).toContainEqual({
    path: "/connections",
    method: "POST",
    body: { publicToken: "public" },
  });
  const boxes = [...container.querySelectorAll<HTMLInputElement>("input")];
  expect(boxes.map((box) => [box.checked, box.disabled])).toEqual([
    [true, false],
    [false, true],
    [false, true],
  ]);
  expect(boxes[2].closest("label")?.textContent).toContain("connected");
  const saved = () => requests.some((r) => r.path === "/connections/c1/accounts" && r.body);
  await click("save");
  const confirm = () => document.querySelector('[role="alertdialog"]');
  expect(confirm()?.textContent).toContain("confirmStart");
  await click("goBack");
  expect([confirm(), saved()]).toEqual([null, false]);
  await click("save");
  await act(async () => confirm()!.querySelectorAll("button")[1].click());
  expect(requests).toContainEqual({
    path: "/connections/c1/accounts",
    method: "POST",
    body: { accountIds: ["p1"], startDate: "2026-12-24" },
  });
  expect(button("connectAnother")).toBeDefined();
});

it("does nothing when Plaid's window is closed, and explains a failure", async () => {
  await render();
  await click("connect");
  await click("consentContinue");
  await act(async () => plaid.onExit(null, { link_session_id: "session" }));
  expect(container.querySelector('[role="alert"]')).toBeNull();
  for (const [error, session] of [
    [{ error_code: "INTERNAL" }, "session"],
    [null, ""],
  ] as const) {
    await click("connect");
    await click("consentContinue");
    expect(container.querySelector('[role="alert"]')).toBeNull();
    await act(async () => plaid.onExit(error, { link_session_id: session }));
    expect(container.querySelector('[role="alert"]')?.textContent).toBe("errConnect");
  }
  expect(requests.some((r) => r.path === "/connections")).toBe(false);
  expect(localStorage.length).toBe(0);
});

it("disconnects only after confirmation", async () => {
  status = { enabled: true, connections: [bank()] };
  await render();
  await click("disconnect");
  expect(requests.some((r) => r.method === "DELETE")).toBe(false);
  await click("disconnect");
  expect(requests).toContainEqual({ path: "/connections/c1", method: "DELETE", body: undefined });
  expect(button("connect")).toBeDefined();
});

it("continues a sign-in that finished on the bank's own site, once", async () => {
  localStorage.setItem("sprout-bank-link", JSON.stringify({ token: "earlier" }));
  window.history.replaceState(null, "", "/settings?oauth_state_id=abc#settings-connected-apps");
  await render();
  expect(plaid.token).toBe("earlier");
  expect(plaid.receivedRedirectUri).toMatch(/\/settings\?oauth_state_id=abc$/);
  expect(window.location.search).toBe("");
  expect(window.location.hash).toBe("#settings-connected-apps");
  expect(requests.some((r) => r.path === "/link-token")).toBe(false);
});

it.each(["needs_reconnect", "expiring"] as const)(
  "signs in again to a bank that is %s",
  async (s) => {
    status = { enabled: true, connections: [bank({ status: s })] };
    await render();
    await click("reconnectAction");
    expect(plaid.token).toBe("again");
    // Closing the window changes nothing.
    await act(async () => plaid.onExit(null, { link_session_id: "session" }));
    expect(requests.some((r) => r.method === "PUT")).toBe(false);
    await click("reconnectAction");
    await act(async () => plaid.onSuccess("public"));
    expect(requests).toContainEqual({
      path: "/connections/c1/reconnect",
      method: "PUT",
      body: undefined,
    });
    expect(requests.some((r) => r.path === "/connections")).toBe(false);
    expect(button("reconnectAction")).toBeUndefined();
    expect(container.textContent).not.toContain("reconnect");
  },
);

it("keeps offering to reconnect when it did not work", async () => {
  status = { enabled: true, connections: [bank({ status: "needs_reconnect" })] };
  reconnectFails = true;
  await render();
  await click("reconnectAction");
  await act(async () => plaid.onSuccess("public"));
  expect(container.querySelector('[role="alert"]')?.textContent).toBe("errReconnect");
  expect(button("reconnectAction")?.disabled).toBe(false);
});

it("does not offer to reconnect a working bank, or with the feature off", async () => {
  status = { enabled: true, connections: [bank()] };
  await render();
  expect(button("reconnectAction")).toBeUndefined();
  act(() => root.unmount());
  root = createRoot(container);
  status = { enabled: false, connections: [bank({ status: "needs_reconnect" })] };
  await render();
  expect(button("disconnect")).toBeDefined();
  expect(button("reconnectAction")).toBeUndefined();
});

it("finishes reconnecting the right bank after a sign-in on the bank's own site", async () => {
  status = { enabled: true, connections: [bank({ status: "needs_reconnect" })] };
  localStorage.setItem("sprout-bank-link", JSON.stringify({ token: "earlier", reconnectId: "c1" }));
  window.history.replaceState(null, "", "/settings?oauth_state_id=abc");
  await render();
  expect(plaid.token).toBe("earlier");
  await act(async () => plaid.onSuccess("public"));
  expect(requests.filter((r) => r.method !== "GET").map((r) => r.path)).toEqual([
    "/connections/c1/reconnect",
  ]);
});

it("does not contact Plaid when the consent note is declined", async () => {
  await render();
  await click("connect");
  const note = document.querySelector('[role="dialog"]')!;
  expect(note.querySelectorAll("li")).toHaveLength(6);
  await click("cancel");
  expect(document.querySelector('[role="dialog"]')).toBeNull();
  expect(open).not.toHaveBeenCalled();
  expect(requests.map((r) => r.path)).toEqual([""]);
});

it("says when a bank has not started yet", async () => {
  status = { enabled: true, connections: [bank({ startDate: "2999-01-01" })] };
  await render();
  expect(container.textContent).toContain("starts");
  expect(container.textContent).not.toContain("since");
});
