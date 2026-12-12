import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DatePicker } from "./DatePicker";

vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("@/state/store", () => ({
  useStore: (selector: (state: { locale: string }) => unknown) => selector({ locale: "en-CA" }),
}));

let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

function render(props: Partial<Parameters<typeof DatePicker>[0]> = {}, onChange = vi.fn()) {
  act(() =>
    root.render(
      <DatePicker
        value="2026-12-09"
        aria-label="Date"
        onChange={(event) => onChange(event.target.value)}
        {...props}
      />,
    ),
  );
  return container.querySelector<HTMLButtonElement>(".date-picker-trigger")!;
}
const press = (key: string, target = document.activeElement as HTMLElement) =>
  act(() => {
    target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  });

describe("DatePicker", () => {
  it("shows the localized value and keeps the ISO value in a hidden input", () => {
    const trigger = render({ name: "when" });
    expect(trigger.textContent).toContain("Dec 9, 2026");
    const native = container.querySelector<HTMLInputElement>('input[name="when"]')!;
    expect(native.value).toBe("2026-12-09");
    expect(native.hidden).toBe(true);
    expect(container.querySelector('input[type="date"]')).toBeNull();
  });

  it("opens a labelled grid focused on the selected day", () => {
    const trigger = render();
    act(() => trigger.click());
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    const dialog = document.querySelector('[role="dialog"]')!;
    expect(dialog.querySelector('[role="grid"]')).not.toBeNull();
    expect(dialog.textContent).toContain("December 2026");
    expect((document.activeElement as HTMLElement).dataset.day).toBe("2026-12-09");
    expect(dialog.querySelectorAll('[role="gridcell"]')).toHaveLength(42);
  });

  it("moves with the keyboard and commits on Enter as a real change event", () => {
    const onChange = vi.fn();
    const trigger = render({}, onChange);
    act(() => trigger.click());
    press("ArrowRight");
    press("ArrowDown");
    expect((document.activeElement as HTMLElement).dataset.day).toBe("2026-12-17");
    press("PageDown");
    expect(document.querySelector('[role="dialog"]')!.textContent).toContain("January 2027");
    press("Enter");
    expect(onChange).toHaveBeenCalledWith("2027-01-17");
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("closes on Escape without changing the value", () => {
    const onChange = vi.fn();
    const trigger = render({}, onChange);
    act(() => trigger.click());
    press("Escape");
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("disables days outside min/max and offers Clear only when optional", () => {
    const onChange = vi.fn();
    const trigger = render({ min: "2026-12-05", max: "2026-12-20" }, onChange);
    act(() => trigger.click());
    const day = (d: string) => document.querySelector<HTMLButtonElement>(`[data-day="${d}"]`)!;
    expect(day("2026-12-04").disabled).toBe(true);
    expect(day("2026-12-21").disabled).toBe(true);
    expect(day("2026-12-05").disabled).toBe(false);
    const clear = [...document.querySelectorAll("button")].find((b) => b.textContent === "clear")!;
    act(() => clear.click());
    expect(onChange).toHaveBeenCalledWith("");

    const required = render({ required: true });
    act(() => required.click());
    const labels = [...document.querySelectorAll(".date-picker-action")].map((b) => b.textContent);
    expect(labels).toEqual(["cancel", "today"]);
  });

  it("lets the caller's Enter handler take precedence over opening", () => {
    const trigger = render({ onKeyDown: (event) => event.preventDefault() });
    trigger.focus();
    press("Enter", trigger);
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    press("ArrowDown", trigger);
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });

  it("can open on mount and reports every close", () => {
    const onClose = vi.fn();
    render({ defaultOpen: true, onClose });
    expect(document.querySelector('[role="dialog"]')).not.toBeNull();
    press("Escape");
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("opens as a modal bottom sheet on phones", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    const trigger = render();
    act(() => trigger.click());
    const dialog = document.querySelector<HTMLElement>('[role="dialog"]')!;
    expect(dialog.dataset.sheet).toBeDefined();
    expect(dialog.getAttribute("aria-modal")).toBe("true");
  });
});
