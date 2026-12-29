import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const { store, push } = vi.hoisted(() => ({ store: { user: { id: "alex" } }, push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("next-intl", () => ({
  useTranslations: () => (key: string, values?: object) => key + JSON.stringify(values ?? ""),
}));
vi.mock("@/state/store", () => ({ useStore: (pick: (s: unknown) => unknown) => pick(store) }));
let desktop = true;
vi.mock("@/hooks/useDesktop", () => ({ useDesktop: () => desktop }));
import { BankSignInAlert } from "./BankSignInAlert";

let container: HTMLDivElement, root: ReturnType<typeof createRoot>;
let status: {
  enabled: boolean;
  connections: { id: string; institutionName: string; status: string; lastSyncedAt: string }[];
};
const bank = (institutionName: string, state = "needs_reconnect", lastSyncedAt = "2026-12-01") => ({
  id: institutionName.split(" ")[0],
  institutionName,
  status: state,
  lastSyncedAt,
});

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.clearAllMocks();
  localStorage.clear();
  desktop = true;
  status = { enabled: true, connections: [bank("Example Bank"), bank("Other Bank", "active")] };
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json(status)),
  );
  container = document.body.appendChild(document.createElement("div"));
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});
const render = (mobile = false) =>
  act(async () => root.render(<BankSignInAlert mobile={mobile} />));
const alert = () => container.querySelector<HTMLElement>(".page-alert");

it.each([false, true])("names the bank and opens Accounts (phone: %s)", async (mobile) => {
  desktop = !mobile;
  await render(mobile);
  expect(alert()?.textContent).toContain('one{"bank":"Example Bank"}');
  await act(async () => alert()!.querySelector<HTMLButtonElement>(".page-alert-action")!.click());
  expect(push).toHaveBeenCalledWith("/accounts", { scroll: false });
});

it("counts several banks", async () => {
  status.connections = [bank("Example Bank"), bank("Other Bank")];
  await render();
  expect(alert()?.textContent).toContain('many{"count":2}');
});

it("stays away when every bank works, or reconnecting is not possible", async () => {
  status.connections = [bank("Example Bank", "active"), bank("Other Bank", "expiring")];
  await render();
  expect(alert()).toBeNull();
  status = { enabled: false, connections: [bank("Example Bank")] };
  await act(async () => document.dispatchEvent(new Event("visibilitychange")));
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(alert()).toBeNull();
});

it("appears when the app is opened again, and asks only once per layout", async () => {
  status.connections = [];
  await render(true);
  expect(fetch).not.toHaveBeenCalled();
  await render();
  expect(alert()).toBeNull();
  status.connections = [bank("Example Bank")];
  await act(async () => document.dispatchEvent(new Event("visibilitychange")));
  expect(alert()).not.toBeNull();
});

it("stays dismissed until a bank stops again", async () => {
  const revisit = () => act(async () => document.dispatchEvent(new Event("visibilitychange")));
  await render();
  await act(async () => alert()!.querySelector<HTMLButtonElement>(".page-alert-close")!.click());
  expect(alert()).toBeNull();
  expect(push).not.toHaveBeenCalled();
  await revisit();
  expect(alert()).toBeNull();
  // Another bank stopping is news; the dismissed one stays out of it.
  status.connections = [bank("Example Bank"), bank("Other Bank")];
  await revisit();
  expect(alert()?.textContent).toContain('one{"bank":"Other Bank"}');
  // Reconnected since, then stopped once more.
  status.connections = [bank("Example Bank", "needs_reconnect", "2026-12-20")];
  await revisit();
  expect(alert()?.textContent).toContain('one{"bank":"Example Bank"}');
});
