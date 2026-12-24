import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { ToastProvider, useToast } from "./Toast";
vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
let root: ReturnType<typeof createRoot>, container: HTMLDivElement;
function Harness() {
  const { showToast } = useToast();
  return (
    <>
      <button onClick={() => showToast("Saved")}>Save</button>
      <button onClick={() => showToast("Failed", "error")}>Fail</button>
      <button
        onClick={() =>
          showToast({ title: "Added", detail: "$5 · Groceries" }, "success", [
            { label: "View", onClick: () => undefined },
            {
              label: "Undo",
              onClick: () => {
                undone();
                showToast("Removed");
              },
            },
          ])
        }
      >
        Share
      </button>
    </>
  );
}
function setup() {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() =>
    root.render(
      <ToastProvider>
        <Harness />
      </ToastProvider>,
    ),
  );
}
/** The toast is already dismissed here; only its exit animation remains. */
function finishExit() {
  expect(container.querySelector(".toast")?.getAttribute("data-leaving")).toBe("true");
  act(() => vi.advanceTimersByTime(150));
}
function pointer(target: Element, type: string, clientY: number) {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientY });
  Object.assign(event, { pointerId: 1, pointerType: "touch" });
  act(() => void target.dispatchEvent(event));
}
const undone = vi.fn();
const button = (name: string) =>
  [...container.querySelectorAll("button")].find((b) => b.textContent === name)!;
afterEach(() => {
  undone.mockClear();
  act(() => root.unmount());
  container.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
it("deduplicates success feedback without extending dismissal", () => {
  setup();
  act(() => container.querySelector("button")!.click());
  act(() => vi.advanceTimersByTime(3000));
  act(() => container.querySelector("button")!.click());
  expect(container.querySelectorAll('[role="status"]')).toHaveLength(1);
  act(() => vi.advanceTimersByTime(2000));
  finishExit();
  expect(container.querySelector('[role="status"]')).toBeNull();
});
it("pauses dismissal while keyboard focus is inside and resumes the remaining time", () => {
  setup();
  act(() => container.querySelector("button")!.click());
  act(() => vi.advanceTimersByTime(1000));
  act(() => container.querySelector<HTMLButtonElement>('[aria-label="dismiss"]')!.focus());
  act(() => vi.advanceTimersByTime(10000));
  expect(container.querySelector('[role="status"]')).not.toBeNull();
  act(() => container.querySelector<HTMLButtonElement>("button")!.focus());
  act(() => vi.advanceTimersByTime(4000));
  finishExit();
  expect(container.querySelector('[role="status"]')).toBeNull();
});
it("announces errors assertively and gives them longer to read", () => {
  setup();
  act(() => container.querySelectorAll("button")[1].click());
  act(() => vi.advanceTimersByTime(5000));
  expect(container.querySelector('[role="alert"]')?.getAttribute("aria-live")).toBe("assertive");
  act(() => vi.advanceTimersByTime(3000));
  finishExit();
  expect(container.querySelector('[role="alert"]')).toBeNull();
});
it("shows the outcome and its details on separate lines", () => {
  setup();
  act(() => button("Share").click());
  const lines = [...container.querySelectorAll(".toast p")].map((p) => p.textContent);
  expect(lines).toEqual(["Added", "$5 · Groceries"]);
});
it("keeps feedback that an action shows immediately", () => {
  setup();
  act(() => button("Share").click());
  act(() => button("Undo").click());
  act(() => vi.advanceTimersByTime(1000));
  expect(undone).toHaveBeenCalledOnce();
  expect(container.querySelector(".toast p")?.textContent).toBe("Removed");
});
it("dismisses on a swipe up without pressing the button under the finger", () => {
  setup();
  act(() => button("Share").click());
  const undo = button("Undo");
  pointer(undo, "pointerdown", 60);
  pointer(undo, "pointermove", 20);
  pointer(undo, "pointerup", 20);
  act(() => undo.click());
  finishExit();
  expect(undone).not.toHaveBeenCalled();
  expect(container.querySelector(".toast")).toBeNull();
});
it("springs back after a short drag and resumes the remaining time", () => {
  setup();
  act(() => button("Save").click());
  const toast = container.querySelector<HTMLElement>(".toast")!;
  pointer(toast, "pointerdown", 60);
  pointer(toast, "pointermove", 45);
  expect(toast.style.getPropertyValue("--swipe-y")).toBe("-15px");
  act(() => vi.advanceTimersByTime(10000));
  pointer(toast, "pointerup", 45);
  expect(toast.style.getPropertyValue("--swipe-y")).toBe("");
  expect(toast.getAttribute("data-leaving")).toBe("false");
  act(() => vi.advanceTimersByTime(5000));
  finishExit();
  expect(container.querySelector(".toast")).toBeNull();
});
