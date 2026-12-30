import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { useAccountSections } from "./AccountSettings";

vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("@/state/store", () => ({
  useStore: (select: (state: unknown) => unknown) =>
    select({
      user: {
        name: "Alex",
        email: "alex@example.test",
        personalEmoji: "🦊",
        budgetCycle: "weekly",
      },
      themePref: "system",
    }),
}));
vi.mock("./VisualThemePicker", () => ({ VisualThemePicker: () => <div>themes</div> }));
vi.mock("./NotificationSettings", () => ({ NotificationSettings: () => <div>push</div> }));
vi.mock("@/components/shared/LanguageToggle", () => ({
  LanguageToggle: () => <div>language</div>,
}));
let root: ReturnType<typeof createRoot>;
let container: HTMLDivElement;
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});
function Sections({ shown }: { shown: boolean }) {
  return useAccountSections(shown).map(({ id, area, content }) => (
    <div key={id} data-section={`${area}-${id}`}>
      {content}
    </div>
  ));
}
it("lists the person's own sections, loading nothing in the hidden layout", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() => root.render(<Sections shown={false} />));
  const sections = () => [...container.querySelectorAll<HTMLElement>("[data-section]")];
  expect(sections().map((node) => node.dataset.section)).toEqual([
    "account-profile",
    "account-security",
    "account-appearance",
    "account-notifications",
  ]);
  expect(container.textContent).toBe("");
  expect(fetch).not.toHaveBeenCalled();
  act(() => root.render(<Sections shown />));
  expect(sections()[0].textContent).toContain("alex@example.test");
  // Everything Edit can change is shown before pressing it.
  for (const shown of ["🦊", "Alex", "cycle.weekly"])
    expect(sections()[0].textContent).toContain(shown);
  expect(sections()[1].querySelector("details")?.open).toBe(false);
  expect(sections()[2].textContent).toContain("themes");
  expect(sections()[3].textContent).toBe("push");
  // Reading link status is safe; showing the sections must never submit a
  // password check or any account mutation.
  expect(fetch).toHaveBeenCalledWith(
    "/api/auth/google/link",
    expect.objectContaining({ cache: "no-store" }),
  );
  expect(fetch.mock.calls.some(([, options]) => options?.method === "POST")).toBe(false);
});
