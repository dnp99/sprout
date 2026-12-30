import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { CategorySetup } from "./CategorySetup";

const choose = vi.hoisted(() => vi.fn());
vi.mock("next-intl", () => ({
  useTranslations: () => (key: string, values?: { count: number; children: number }) =>
    values ? `${key} ${values.count}/${values.children}` : key,
}));
vi.mock("@/state/store", () => ({
  useStore: (select: (state: unknown) => unknown) => select({ chooseCategorySet: choose }),
}));

let root: ReturnType<typeof createRoot>;
let container: HTMLDivElement;
beforeEach(async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  choose.mockReset().mockResolvedValue(undefined);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () => root.render(<CategorySetup />));
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});
const radio = (value: string) =>
  container.querySelector<HTMLInputElement>(`input[value="${value}"]`)!;
const submit = () =>
  act(async () => container.querySelector<HTMLButtonElement>("button[type=submit]")!.click());

it("explains both lists and starts on Simple", async () => {
  expect(radio("simple").checked).toBe(true);
  expect(container.textContent).toContain("simple.body 10/0");
  expect(container.textContent).toContain("detailed.body 20/60");
  expect(container.textContent).toContain("Snacks & Drinks");
  await submit();
  expect(choose).toHaveBeenCalledWith("simple");
});

it("saves Detailed, and lets the person try again when saving fails", async () => {
  await act(async () => radio("detailed").click());
  choose.mockRejectedValueOnce(new Error("offline"));
  await submit();
  expect(container.querySelector("[role=alert]")?.textContent).toBe("failed");
  expect(radio("detailed").checked).toBe(true);
  await submit();
  expect(choose.mock.calls).toEqual([["detailed"], ["detailed"]]);
  expect(container.querySelector("[role=alert]")).toBeNull();
});
