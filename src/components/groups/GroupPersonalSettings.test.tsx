import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import messages from "@/messages/en-CA.json";
import { GroupPersonalSettings } from "./GroupPersonalSettings";

const { groupFetch } = vi.hoisted(() => ({ groupFetch: vi.fn() }));
vi.mock("@/state/groups", () => ({ groupFetch }));
vi.mock("@/components/ui/Toast", () => ({ useToast: () => ({ showToast: vi.fn() }) }));
vi.mock("@/state/store", () => ({
  useStore: (select: (state: object) => unknown) => select({ categories: [], refresh: vi.fn() }),
}));

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});
async function render(showOption: boolean) {
  groupFetch.mockResolvedValue({
    prefs: { showOption, lastChecked: true, addFromOthers: true, defaultCategoryId: null },
    linkedCount: 0,
  });
  await act(async () =>
    root.render(
      <NextIntlClientProvider locale="en-CA" messages={messages}>
        <GroupPersonalSettings groupId="g" onChanged={vi.fn()} />
      </NextIntlClientProvider>,
    ),
  );
}
const switches = () =>
  [...host.querySelectorAll('[role="switch"]')].map((el) => el.getAttribute("aria-label"));

it("says which box starts ticked and that it follows the last choice", async () => {
  await render(true);
  expect(switches()).toEqual([
    "Offer to add my share to Personal",
    "Start with the box ticked",
    "Add my share when others record expenses",
  ]);
  expect(host.textContent).toContain("Shows a tick box when you add or edit a group expense.");
  expect(host.textContent).toContain("Changes to match your last choice.");
});

it("hides the starting state when the box is never shown", async () => {
  await render(false);
  expect(switches()).not.toContain("Start with the box ticked");
});
