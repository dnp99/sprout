import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { InboxItem } from "@/lib/inbox/dto";
import { CURRENT_RELEASE } from "@/lib/whats-new";
import { NotificationBell } from "./NotificationBell";

const mocks = vi.hoisted(() => ({
  desktop: true,
  push: vi.fn(),
  fetchInbox: vi.fn(),
  updateInboxReq: vi.fn(),
  state: {} as Record<string, unknown>,
  listeners: new Set<() => void>(),
}));
vi.mock("next-intl", () => ({
  useTranslations: () => (key: string, values?: { count?: number }) =>
    values?.count === undefined ? key : `${key} ${values.count}`,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push }),
  usePathname: () => "/groups/maple-house/home",
}));
vi.mock("@/lib/bank-sync/client", () => ({ fetchBankSync: async () => ({ enabled: true }) }));
vi.mock("@/components/settings/AppearanceDialog", () => ({
  AppearanceDialog: ({ onClose }: { onClose: () => void }) => (
    <button data-appearance onClick={onClose} />
  ),
}));
vi.mock("@/hooks/useDesktop", () => ({ useDesktop: () => mocks.desktop }));
vi.mock("@/lib/inbox/client", () => ({
  fetchInbox: mocks.fetchInbox,
  updateInboxReq: mocks.updateInboxReq,
}));
vi.mock("@/state/store", async () => {
  const { useSyncExternalStore } = await import("react");
  return {
    useStore: (select: (s: unknown) => unknown) =>
      useSyncExternalStore(
        (notify) => {
          mocks.listeners.add(notify);
          return () => mocks.listeners.delete(notify);
        },
        () => select(mocks.state),
      ),
  };
});

const item = (id: string, patch: Partial<InboxItem> = {}): InboxItem => ({
  id,
  kind: "group",
  title: "Maple House",
  body: `Body ${id}`,
  at: "2026-10-02T12:00:00.000Z",
  unread: true,
  href: "/groups/maple-house/transactions",
  ...patch,
});
const acknowledge = vi.fn();
let root: ReturnType<typeof createRoot>, host: HTMLDivElement;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  mocks.desktop = true;
  mocks.fetchInbox.mockReset();
  mocks.updateInboxReq.mockReset().mockResolvedValue(undefined);
  mocks.push.mockReset();
  acknowledge.mockReset().mockResolvedValue(undefined);
  mocks.state = {
    user: { id: "alex", whatsNewSeenVersion: 0 },
    acknowledgeRelease: acknowledge,
    locale: "en-CA",
    inbox: null,
    set: (patch: object) => {
      mocks.state = { ...mocks.state, ...patch };
      mocks.listeners.forEach((notify) => notify());
    },
  };
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});
async function render(layout: "rail" | "phone" = "rail", onNavigate?: (href: string) => void) {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () =>
    root.render(<NotificationBell layout={layout} context="personal" onNavigate={onNavigate} />),
  );
  return host.querySelector<HTMLButtonElement>('[aria-haspopup="dialog"]')!;
}
const panel = () => document.querySelector<HTMLElement>('[role="dialog"]');
const press = (label: string) =>
  act(async () =>
    [...panel()!.querySelectorAll("button")]
      .find((button) => (button.getAttribute("aria-label") ?? button.textContent) === label)!
      .click(),
  );

it("marks what it shows as read, but keeps its dot until closed", async () => {
  mocks.fetchInbox.mockResolvedValue([item("b"), item("a", { unread: false })]);
  const bell = await render();
  expect(bell.getAttribute("aria-label")).toBe("titleUnread 1");
  expect(bell.querySelector("[data-unread]")).not.toBeNull();
  await act(async () => bell.click());
  expect(mocks.updateInboxReq).toHaveBeenCalledExactlyOnceWith({
    type: "read",
    through: item("b").at,
  });
  expect(bell.querySelector("[data-unread]")).toBeNull();
  const [first, second] = panel()!.querySelectorAll("li");
  expect(first.querySelector(".sr-only")!.textContent).toBe("new");
  expect(second.querySelector(".sr-only")).toBeNull();
  await act(async () => window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })));
  expect(panel()).toBeNull();
  expect(document.activeElement).toBe(bell);
});

it("opens a message's page, through the group's own check when there is one", async () => {
  mocks.fetchInbox.mockResolvedValue([item("a"), item("b", { href: null })]);
  const onNavigate = vi.fn();
  const bell = await render("rail", onNavigate);
  await act(async () => bell.click());
  const rows = panel()!.querySelectorAll("li");
  expect(rows[1].querySelector("button")).toBeNull();
  await act(async () => rows[0].querySelector("button")!.click());
  expect(onNavigate).toHaveBeenCalledExactlyOnceWith("/groups/maple-house/transactions");
  expect(mocks.push).not.toHaveBeenCalled();
  expect(panel()).toBeNull();
});

it("has What's new beside the notifications, and counts it as seen there", async () => {
  mocks.fetchInbox.mockResolvedValue([item("a")]);
  const onNavigate = vi.fn();
  const bell = await render("rail", onNavigate);
  await act(async () => bell.click());
  const tabs = () => [...panel()!.querySelectorAll('[role="tab"]')];
  expect(tabs().map((tab) => tab.getAttribute("aria-selected"))).toEqual(["true", "false"]);
  expect(acknowledge).not.toHaveBeenCalled();
  await press("menu");
  expect(acknowledge).toHaveBeenCalledExactlyOnceWith(CURRENT_RELEASE.version);
  expect(panel()!.textContent).toContain("trends.title");
  expect(panel()!.textContent).not.toContain("clearAll");
  // Highlights leave through the same check as notifications.
  await press("trends.action");
  expect(onNavigate).toHaveBeenCalledExactlyOnceWith("/groups/maple-house/trends");
  expect(panel()).toBeNull();
  // It always opens on the notifications.
  await act(async () => bell.click());
  expect(tabs()[0].getAttribute("aria-selected")).toBe("true");
  await press("menu");
  await press("themes.action");
  expect(panel()).toBeNull();
  await act(async () => document.querySelector<HTMLElement>("[data-appearance]")!.click());
  expect(document.querySelector("[data-appearance]")).toBeNull();
});

it("keeps its name on phones, where the tabs are the dialog's title", async () => {
  mocks.desktop = false;
  mocks.fetchInbox.mockResolvedValue([]);
  const bell = await render("phone");
  await act(async () => bell.click());
  expect(panel()!.getAttribute("aria-label")).toBe("title");
  expect(panel()!.querySelectorAll('header [role="tab"]')).toHaveLength(2);
});

it("clears only once saved, and says so when it could not", async () => {
  mocks.fetchInbox.mockResolvedValue([item("a", { unread: false })]);
  const bell = await render();
  await act(async () => bell.click());
  mocks.updateInboxReq.mockRejectedValueOnce(new Error("offline"));
  await press("clearAll");
  expect(panel()!.querySelector('[role="alert"]')!.textContent).toBe("clearFailed");
  expect(panel()!.querySelectorAll("li")).toHaveLength(1);
  await press("clearAll");
  expect(panel()!.querySelectorAll("li")).toHaveLength(0);
  expect(panel()!.textContent).toContain("empty");
});

it("offers another try when nothing could be loaded", async () => {
  mocks.fetchInbox.mockRejectedValue(new Error("offline"));
  const bell = await render();
  await act(async () => bell.click());
  expect(panel()!.textContent).toContain("loadFailed");
  mocks.fetchInbox.mockResolvedValue([]);
  await press("retry");
  expect(panel()!.textContent).toContain("empty");
});

it("stays quiet in the layout that is not on screen", async () => {
  mocks.desktop = false;
  await render("rail");
  expect(mocks.fetchInbox).not.toHaveBeenCalled();
});
