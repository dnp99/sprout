import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { useMobileBackLayer } from "@/hooks/useMobileBackLayer";
import { ConfirmAction } from "./ConfirmAction";
import { LogoutAction } from "@/components/settings/LogoutAction";
vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
let root: ReturnType<typeof createRoot>, container: HTMLDivElement;
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});
it("cancels without calling the action and runs it once after explicit confirmation", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const action = vi.fn();
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() => root.render(<ConfirmAction onClick={action}>Delete</ConfirmAction>));
  const trigger = container.querySelector("button")!;
  trigger.focus();
  act(() => trigger.click());
  expect(action).not.toHaveBeenCalled();
  act(() => document.querySelectorAll<HTMLButtonElement>('[role="alertdialog"] button')[0].click());
  expect(action).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(trigger);
  act(() => trigger.click());
  act(() => document.querySelectorAll<HTMLButtonElement>('[role="alertdialog"] button')[1].click());
  expect(action).toHaveBeenCalledTimes(1);
});
it("lets Back cancel only the confirmation, not the editor underneath", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const frames: FrameRequestCallback[] = [];
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => frames.push(callback));
  const flush = () => act(() => frames.splice(0).forEach((callback) => callback(0)));
  const closeEditor = vi.fn();
  const action = vi.fn();
  function Editor() {
    useMobileBackLayer(true, closeEditor);
    return <ConfirmAction onClick={action}>Delete</ConfirmAction>;
  }
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() => root.render(<Editor />));
  flush();
  const editing = window.history.state;
  act(() => container.querySelector("button")!.click());
  flush();
  expect(window.history.state).not.toEqual(editing);
  act(() => {
    window.history.replaceState(editing, "");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  flush();
  expect(document.querySelector('[role="alertdialog"]')).toBeNull();
  expect(closeEditor).not.toHaveBeenCalled();
  expect(action).not.toHaveBeenCalled();
});
it("renders logout as an immediate native link without a confirmation gate", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() => root.render(<LogoutAction className="row" />));
  expect(container.querySelector("a")?.getAttribute("href")).toBe("/logout");
  expect(container.querySelector("a")?.className).toContain("text-danger");
  expect(document.querySelector('[role="alertdialog"]')).toBeNull();
});
