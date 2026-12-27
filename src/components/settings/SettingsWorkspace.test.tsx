import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Tags, KeyRound } from "lucide-react";
import {
  SettingsWorkspace,
  settingsSectionFromHash,
  showSettingsSection,
} from "./SettingsWorkspace";

let desktop = false;
vi.mock("@/hooks/useDesktop", () => ({ useDesktop: () => desktop }));
vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
let root: ReturnType<typeof createRoot>;
let container: HTMLDivElement;
function Draft() {
  const [value, setValue] = useState("");
  return (
    <>
      <input aria-label="Draft" value={value} onChange={(event) => setValue(event.target.value)} />
      <button onClick={() => setValue("Saved draft")}>Write draft</button>
    </>
  );
}
const sections = [
  { id: "categories", label: "Categories", icon: Tags, content: <Draft /> },
  {
    id: "connected-apps",
    label: "Personal capture",
    icon: KeyRound,
    content: <p>Capture setup</p>,
  },
];
beforeEach(() => {
  desktop = false;
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  Element.prototype.scrollIntoView = vi.fn();
  window.history.replaceState(null, "", "/settings");
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});
const render = (busy = false) =>
  act(() => root.render(<SettingsWorkspace ledger="Personal" sections={sections} busy={busy} />));
function click(label: string) {
  const button = Array.from(container.querySelectorAll<HTMLButtonElement>("button")).find(
    (node) => node.textContent === label,
  )!;
  act(() => button.click());
}
async function back(system = false) {
  await act(async () => {
    // History traversal is asynchronous: wait for its event, not a 20ms race
    // that can expire while the full suite is running under load.
    const traversed = new Promise<void>((resolve) =>
      window.addEventListener("popstate", () => resolve(), { once: true }),
    );
    if (system) window.history.back();
    else click("back");
    await traversed;
  });
}
it("keeps mobile destinations discoverable and preserves drafts across sections and resize", async () => {
  render();
  expect(container.querySelector("input")!.closest("[hidden]")).not.toBeNull();
  click("Categories");
  click("Write draft");
  await back();
  expect(window.location.hash).toBe("");
  expect(container.querySelector('[aria-current="page"]')).toBeNull();
  click("Personal capture");
  await back(true);
  expect(window.location.hash).toBe("");
  click("Categories");
  expect(container.querySelector("input")!.value).toBe("Saved draft");
  desktop = true;
  render();
  click("Personal capture");
  click("Categories");
  expect(container.querySelector("input")!.value).toBe("Saved draft");
  expect(window.location.hash).toBe("#settings-categories");
});
it("opens the legacy capture anchor and blocks section changes during group operations", () => {
  window.history.replaceState(null, "", "/settings#connected-apps");
  render(true);
  expect(container.querySelector('[aria-current="page"]')?.textContent).toBe("Personal capture");
  click("Categories");
  expect(container.querySelector('[aria-current="page"]')?.textContent).toBe("Personal capture");
  expect(window.location.hash).toBe("#connected-apps");
});
it("defaults desktop to the first panel and responds to fragment navigation", () => {
  desktop = true;
  render();
  expect(container.querySelector('[aria-current="page"]')?.textContent).toBe("Categories");
  act(() => {
    window.history.replaceState(null, "", "/settings#settings-connected-apps");
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });
  expect(container.querySelector('[aria-current="page"]')?.textContent).toBe("Personal capture");
  expect(settingsSectionFromHash("#settings-unknown", ["categories"])).toBeNull();
});
it("moves an open workspace to a section and back to its index from outside", () => {
  desktop = false;
  render();
  act(() => showSettingsSection("categories"));
  expect(window.location.hash).toBe("#settings-categories");
  expect(container.querySelector('[aria-current="page"]')?.textContent).toBe("Categories");
  act(() => showSettingsSection(null));
  expect(window.location.hash).toBe("");
  expect(container.querySelector('[aria-current="page"]')).toBeNull();
});
it("heads the open ledger's own sections with its name", () => {
  render();
  expect(container.querySelector("nav p")?.textContent).toBe("Personal");
});
