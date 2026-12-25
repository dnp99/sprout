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
let status: { enabled: boolean; connections: { institutionName: string; status: string }[] };
const bank = (institutionName: string, state = "needs_reconnect") => ({
  institutionName,
  status: state,
});

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.clearAllMocks();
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
const alert = () => container.querySelector<HTMLButtonElement>(".page-alert");

it.each([false, true])("names the bank and opens its settings (phone: %s)", async (mobile) => {
  desktop = !mobile;
  await render(mobile);
  expect(alert()?.textContent).toContain('one{"bank":"Example Bank"}');
  await act(async () => alert()!.click());
  expect(push).toHaveBeenCalledWith("/settings#settings-connected-apps", { scroll: false });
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
