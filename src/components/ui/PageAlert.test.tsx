import { act } from "react";
import { CircleAlert } from "lucide-react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PageAlert } from "./PageAlert";

let host: HTMLDivElement, root: ReturnType<typeof createRoot>;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});
const card = () => host.querySelector<HTMLElement>(".page-alert")!;

it("announces an error, with or without a way to retry", () => {
  act(() => root.render(<PageAlert icon={CircleAlert} title="No file" tone="error" />));
  expect(card().getAttribute("role")).toBe("alert");
  expect(card().dataset.tone).toBe("error");
  const retry = vi.fn();
  act(() =>
    root.render(
      <PageAlert icon={CircleAlert} title="Offline" tone="error" action="Reload" onClick={retry} />,
    ),
  );
  expect(card().getAttribute("role")).toBe("alert");
  act(() => card().querySelector("button")!.click());
  expect(retry).toHaveBeenCalledOnce();
  expect(card().querySelector(".page-alert-close")).toBeNull();
});

it("is quiet when nothing failed", () => {
  act(() => root.render(<PageAlert icon={CircleAlert} detail="Linked." />));
  expect(card().getAttribute("role")).toBe("note");
  expect(card().dataset.tone).toBeUndefined();
  expect(card().textContent).toBe("Linked.");
});
