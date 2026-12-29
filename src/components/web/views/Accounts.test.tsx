import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => "en-CA",
}));
const { state, activity } = vi.hoisted(() => ({
  state: { selectedAccountId: "", set: vi.fn() },
  activity: { rows: [] as object[], pending: [], loading: false },
}));
vi.mock("@/state/store", () => ({
  useStore: (pick: (s: unknown) => unknown) => pick({ ...state, locale: "en-CA" }),
}));
vi.mock("@/hooks/useDesktop", () => ({ useDesktop: () => true }));
vi.mock("@/hooks/useBankSync", () => {
  const account = { mask: null, type: "depository", subtype: null, balanceCents: null };
  const accounts = [
    { ...account, id: "a1", name: "Everyday" },
    { ...account, id: "a2", name: "Rainy day" },
  ];
  const bank = { institutionName: "Example Bank", startDate: "2026-12-24", accounts };
  return { useBankStatus: () => ({ enabled: true, connections: [bank] }) };
});
vi.mock("@/components/accounts/AccountsReturn", () => ({ AccountsReturn: () => null }));
vi.mock("@/components/accounts/AccountList", () => ({
  AccountList: ({ selectedId, quiet }: { selectedId: string | null; quiet: boolean }) => (
    <nav>{quiet ? "quiet" : String(selectedId)}</nav>
  ),
}));
vi.mock("@/components/accounts/useAccountActivity", () => ({
  useAccountActivity: (_: unknown, __: boolean, chosen?: string) => ({
    ...activity,
    quiet: !activity.rows.length,
    rows: activity.rows.filter((row) => !chosen || chosen === (row as { a: string }).a),
  }),
}));
vi.mock("../DesktopTransactionList", async () => {
  const { useRowNote } = await import("@/components/shared/row-account");
  const Row = ({ id }: { id: string }) => <li>{useRowNote(id, "Lunch")}</li>;
  return {
    DesktopTransactionList: ({ rows }: { rows: { a: string }[] }) =>
      rows.map(({ a }) => <Row key={a} id={a} />),
  };
});
import { Accounts } from "./Accounts";

let container: HTMLDivElement, root: ReturnType<typeof createRoot>;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.body.appendChild(document.createElement("div"));
  root = createRoot(container);
  activity.rows = [{ a: "a1" }];
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});
const render = (selectedAccountId: string) => {
  state.selectedAccountId = selectedAccountId;
  act(() => root.render(<Accounts />));
  return [
    container.querySelector("nav")!.textContent,
    container.querySelector("h2")!.textContent,
    container.querySelector("li")?.textContent,
  ];
};

it("opens on every account's activity, naming the account on each row", () => {
  expect(render("")).toEqual(["null", "all", "Everyday · Lunch"]);
  // Gone since it was chosen, by disconnecting its bank for example.
  expect(render("gone")).toEqual(["null", "all", "Everyday · Lunch"]);
  expect(render("a1")).toEqual(["a1", "Everyday", "Lunch"]);
});

it("shows only the accounts until one of them has activity", () => {
  activity.rows = [];
  state.selectedAccountId = "a1";
  act(() => root.render(<Accounts />));
  expect(container.querySelector("nav")!.textContent).toBe("quiet");
  expect(container.querySelector("section")).toBeNull();
});

it("explains an account without activity in a card no taller than its text", () => {
  expect(render("a2")).toEqual(["a2", "Rainy day", undefined]);
  expect(container.textContent).toContain("noActivityHint");
  expect(container.querySelector("section")!.className).not.toContain("self-stretch");
  render("a1");
  expect(container.querySelector("section")!.className).toContain("self-stretch");
});
