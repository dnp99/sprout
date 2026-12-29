import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { BankAccount, BankConnection, BankSyncStatus } from "@/lib/bank-sync/dto";

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => "en-CA",
}));
vi.mock("@/components/ui/DatePicker", () => ({
  DatePicker: ({ value }: { value: string }) => <output>{value}</output>,
}));
const { set, push, view } = vi.hoisted(() => ({
  set: vi.fn(),
  push: vi.fn(),
  view: { desktop: true },
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/hooks/useDesktop", () => ({ useDesktop: () => view.desktop }));
vi.mock("@/state/store", async () => {
  const { create } = await import("zustand");
  const useStore = create<Record<string, unknown>>()((apply) => ({
    user: { id: "alex" },
    locale: "en-CA",
    bankSync: null,
    balancesHidden: false,
    setBalancesHidden: (balancesHidden: boolean) => apply({ balancesHidden }),
    set: (patch: object) => {
      set(patch);
      apply(patch);
    },
  }));
  return { useStore };
});
import { useStore } from "@/state/store";
import { AccountList } from "./AccountList";
import { BankList } from "./BankList";
import { holdBankReturn } from "./plaid-link";

const select = vi.fn();
let container: HTMLDivElement, root: ReturnType<typeof createRoot>;
let status: BankSyncStatus;
let reconnectFails = false;
let balancesFail = false;
let requests: { path: string; method: string; body: unknown }[];
let plaid: {
  onSuccess(token: string): void;
  onExit(error: unknown, metadata: { link_session_id: string }): void;
} & Record<string, unknown>;
const open = vi.fn();

const bank = (over: Partial<BankConnection> = {}): BankConnection => ({
  id: "c1",
  institutionName: "Example Bank",
  status: "active",
  startDate: "2026-12-24",
  lastSyncedAt: "2026-12-26T12:00:00.000Z",
  showsBalances: true,
  accounts: [
    {
      id: "a1",
      name: "Chequing",
      mask: "1234",
      type: "depository",
      subtype: "checking",
      balanceCents: 150000,
    },
  ],
  ...over,
});

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  requests = [];
  reconnectFails = false;
  balancesFail = false;
  status = { enabled: true, connections: [] };
  open.mockClear();
  set.mockClear();
  select.mockClear();
  (useStore as unknown as { setState(patch: object): void }).setState({
    bankSync: null,
    balancesHidden: false,
  });
  view.desktop = true;
  push.mockClear();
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
    if (path === "/balances") {
      if (balancesFail) return Response.json({}, { status: 502 });
      status = { ...status, connections: [bank()] };
    }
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

/** Settings → Banks. */
const render = () => act(async () => root.render(<BankList />));
/** The Accounts page's list. */
const renderPage = (quiet = false) =>
  act(async () => root.render(<AccountList quiet={quiet} onSelect={select} />));
const button = (text: string) =>
  [...document.querySelectorAll("button")].filter((b) => b.textContent === text).at(-1);
const click = (text: string) => act(async () => button(text)!.click());

const manage = () =>
  act(async () =>
    container.querySelector<HTMLButtonElement>('button[aria-label="manageBank"]')!.click(),
  );
const dialog = () => document.querySelector('[role="dialog"]');

it("sends people without the feature Home", async () => {
  status = { enabled: false, connections: [] };
  await renderPage();
  expect(set).toHaveBeenLastCalledWith({ webView: "overview", mobileScreen: "home" });
  expect(container.textContent).not.toContain("connect");
});

it("lists accounts by kind and opens the chosen one, or all of them", async () => {
  const card: BankAccount = {
    id: "a2",
    name: "Visa",
    mask: "5678",
    type: "credit",
    subtype: "credit card",
    balanceCents: 42010,
  };
  const savings = { ...bank().accounts[0], id: "a3", name: "Rainy day", subtype: "savings" };
  status = {
    enabled: true,
    connections: [bank({ accounts: [card, savings, ...bank().accounts] })],
  };
  await renderPage();
  const groups = [...container.querySelectorAll("section")].map((s) => s.textContent);
  expect(groups[0]).toMatch(/^chequing.*Chequing/);
  expect(groups[1]).toMatch(/^savings.*Rainy day/);
  expect(groups[2]).toMatch(/^cards.*Visa/);
  const row = [...container.querySelectorAll("button")].find((b) =>
    b.textContent!.includes("Visa"),
  );
  await act(async () => row!.click());
  expect(select).toHaveBeenLastCalledWith("a2");
  await click("all");
  expect(select).toHaveBeenLastCalledWith(null);
});

it("shows balances with a total, and says which way a card's goes", async () => {
  const card = (id: string, balanceCents: number | null): BankAccount => ({
    id,
    name: id,
    mask: null,
    type: "credit",
    subtype: "credit card",
    balanceCents,
  });
  const show = async (...cards: ReturnType<typeof card>[]) => {
    status = { enabled: true, connections: [bank({ accounts: [...bank().accounts, ...cards] })] };
    act(() => root.unmount());
    root = createRoot(container);
    await renderPage();
    return [...container.querySelectorAll("section")].map((s) => s.textContent);
  };
  const [cash, owed] = await show(card("a", 42010), card("b", -2000));
  expect(cash).toMatch(/^chequing\$1,500.*\$1,500$/);
  expect(owed).toMatch(/^cards\$400\.10 owed.*\$420\.10owed.*\$20credit$/);
  // An unknown balance is never $0, and leaves the group without a total.
  const [, unknown] = await show(card("a", 42010), card("b", null));
  expect(unknown).toMatch(/^cardsa/);
  expect(unknown).toMatch(/noBalance—$/);
});

it("asks before showing balances for a bank connected earlier", async () => {
  const before = bank({
    showsBalances: false,
    accounts: [{ ...bank().accounts[0], balanceCents: null }],
  });
  status = { enabled: true, connections: [before] };
  await render();
  expect(container.textContent).toContain("consentPoints.balances");
  expect(container.textContent).not.toContain("$");
  balancesFail = true;
  await click("showBalances");
  expect(container.querySelector('[role="alert"]')?.textContent).toBe("errBalances");
  balancesFail = false;
  await click("showBalances");
  expect(button("showBalances")).toBeUndefined();
  expect(container.textContent).toContain("$1,500");
  act(() => root.unmount());
  root = createRoot(container);
  status = { enabled: false, connections: [before] };
  await render();
  expect(button("showBalances")).toBeUndefined();
});

it("offers another try when the banks could not be loaded", async () => {
  const working = fetch;
  vi.stubGlobal("fetch", async () => Response.json({}, { status: 500 }));
  await render();
  expect(container.querySelector('[role="alert"]')?.textContent).toBe("errAccounts");
  vi.stubGlobal("fetch", working);
  await click("retry");
  expect(button("connect")).toBeDefined();
});

it("offers only disconnecting once the feature is switched off", async () => {
  status = { enabled: false, connections: [bank(), bank({ id: "c2", status: "choosing" })] };
  await render();
  expect(container.textContent).toContain("paused");
  await manage();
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
    body: { publicToken: "public", balances: true },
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
  expect(button("disconnect")).toBeUndefined();
  await manage();
  await click("disconnect");
  expect(requests.some((r) => r.method === "DELETE")).toBe(false);
  await click("disconnect");
  expect(requests).toContainEqual({ path: "/connections/c1", method: "DELETE", body: undefined });
  expect(dialog()).toBeNull();
  expect(button("connect")).toBeDefined();
});

it("continues a sign-in that finished on the bank's own site, once", async () => {
  localStorage.setItem("sprout-bank-link", JSON.stringify({ token: "earlier" }));
  window.history.replaceState(null, "", "/settings?oauth_state_id=abc#settings-connected-apps");
  holdBankReturn();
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
    await manage();
    await click("reconnectAction");
    // Plaid's window must not compete with ours for the keyboard.
    expect(dialog()).toBeNull();
    expect(plaid.token).toBe("again");
    // Closing the window changes nothing.
    await act(async () => plaid.onExit(null, { link_session_id: "session" }));
    expect(requests.some((r) => r.method === "PUT")).toBe(false);
    await manage();
    await click("reconnectAction");
    await act(async () => plaid.onSuccess("public"));
    expect(requests).toContainEqual({
      path: "/connections/c1/reconnect",
      method: "PUT",
      body: undefined,
    });
    expect(requests.some((r) => r.path === "/connections")).toBe(false);
    expect(container.querySelector(".page-alert")).toBeNull();
    expect(container.textContent).not.toContain("reconnect");
  },
);

it("keeps offering to reconnect when it did not work", async () => {
  status = { enabled: true, connections: [bank({ status: "needs_reconnect" })] };
  reconnectFails = true;
  await render();
  const alert = () => container.querySelector<HTMLButtonElement>(".page-alert")!;
  expect(alert().textContent).toContain("balancesFrom");
  await act(async () => alert().click());
  await act(async () => plaid.onSuccess("public"));
  expect(container.querySelector('[role="alert"]')?.textContent).toBe("errReconnect");
  expect(alert()).not.toBeNull();
});

it("does not offer to reconnect a working bank, or with the feature off", async () => {
  status = { enabled: true, connections: [bank()] };
  await render();
  await manage();
  expect(button("reconnectAction")).toBeUndefined();
  act(() => root.unmount());
  root = createRoot(container);
  status = { enabled: false, connections: [bank({ status: "needs_reconnect" })] };
  await render();
  expect(container.querySelector(".page-alert")).toBeNull();
  await manage();
  expect(button("disconnect")).toBeDefined();
  expect(button("reconnectAction")).toBeUndefined();
});

it("finishes reconnecting the right bank after a sign-in on the bank's own site", async () => {
  status = { enabled: true, connections: [bank({ status: "needs_reconnect" })] };
  localStorage.setItem("sprout-bank-link", JSON.stringify({ token: "earlier", reconnectId: "c1" }));
  window.history.replaceState(null, "", "/settings?oauth_state_id=abc");
  holdBankReturn();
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
  expect(note.querySelectorAll("li")).toHaveLength(8);
  await click("cancel");
  expect(document.querySelector('[role="dialog"]')).toBeNull();
  expect(open).not.toHaveBeenCalled();
  expect(requests.map((r) => r.path)).toEqual([""]);
});

it("says when a bank has not started yet", async () => {
  status = { enabled: true, connections: [bank({ startDate: "2999-01-01" })] };
  await render();
  await manage();
  expect(dialog()?.textContent).toContain("starts");
  expect(dialog()?.textContent).not.toContain("since");
});

it("lists each bank's accounts in Settings, and opens one where Back returns there", async () => {
  const other = bank({
    id: "c2",
    institutionName: "Other Bank",
    accounts: [{ ...bank().accounts[0], id: "a2", name: "Savings", balanceCents: 900 }],
  });
  status = { enabled: true, connections: [bank(), other] };
  await render();
  const banks = [...container.querySelectorAll("section")].map((s) => s.textContent);
  expect(banks[0]).toMatch(/^Example Bank.*Chequing.*\$1,500$/);
  expect(banks[1]).toMatch(/^Other Bank.*Savings.*\$9$/);
  const open = () =>
    act(async () =>
      [...container.querySelectorAll("button")]
        .find((b) => b.textContent!.includes("Savings"))!
        .click(),
    );
  await open();
  expect(set).toHaveBeenLastCalledWith({ selectedAccountId: "a2" });
  expect(push).toHaveBeenCalledExactlyOnceWith("/accounts", { scroll: false });
  view.desktop = false;
  await render();
  await open();
  expect(set).toHaveBeenLastCalledWith({ selectedAccountId: "a2", mobileScreen: "accountDetail" });
  expect(push).toHaveBeenCalledOnce();
});

it("hides and shows every balance and total with the eye", async () => {
  status = { enabled: true, connections: [bank()] };
  await renderPage();
  const eye = (label: string) =>
    container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`);
  expect(container.textContent!.match(/\$1,500/g)).toHaveLength(2);
  await act(async () => eye("hideBalances")!.click());
  expect(container.textContent).not.toContain("1,500");
  expect(container.textContent!.match(/balanceHidden\$\*{4}/g)).toHaveLength(2);
  await act(async () => eye("revealBalances")!.click());
  expect(container.textContent).toContain("$1,500");
  // Nothing to hide until a bank has given a balance.
  act(() => root.unmount());
  root = createRoot(container);
  status = {
    enabled: true,
    connections: [bank({ accounts: [{ ...bank().accounts[0], balanceCents: null }] })],
  };
  await renderPage();
  expect(eye("hideBalances")).toBeNull();
});

it("leaves looking after banks to Settings, but can connect the first one", async () => {
  await renderPage();
  expect(button("connect")).toBeDefined();
  act(() => root.unmount());
  root = createRoot(container);
  status = { enabled: true, connections: [bank()] };
  await renderPage();
  // One account is the same as all of them.
  expect(button("all")).toBeUndefined();
  expect(button("connectAnother")).toBeUndefined();
  expect(container.querySelector('button[aria-label="manageBank"]')).toBeNull();
  await click("manageBanks");
  expect(push).toHaveBeenCalledExactlyOnceWith("/settings#settings-banks", { scroll: false });
});

it("offers All activity, and opening an account, only once there is some", async () => {
  const [account] = bank().accounts;
  const accounts = [account, { ...account, id: "a2", name: "Savings" }];
  status = { enabled: true, connections: [bank({ accounts })] };
  const rows = () => [...container.querySelectorAll("section button")].length;
  await renderPage(true);
  expect(container.textContent).toContain("Savings");
  expect(container.textContent).toContain("noActivityHint");
  expect([button("all"), rows()]).toEqual([undefined, 0]);
  await renderPage();
  expect(container.textContent).not.toContain("noActivityHint");
  expect(rows()).toBe(2);
  await click("all");
  expect(select).toHaveBeenLastCalledWith(null);
});
