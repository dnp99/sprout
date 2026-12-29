import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { MerchantMark } from "./MerchantMark";

let host: HTMLDivElement, root: ReturnType<typeof createRoot>;
const asked = () =>
  vi.mocked(fetch).mock.calls.map(([, init]) => JSON.parse(String(init!.body)).names);
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
const show = async (...names: string[]) => {
  act(() =>
    root.render(
      <>
        {names.map((name, index) => (
          <MerchantMark key={index} name={name} />
        ))}
      </>,
    ),
  );
  await act(() => vi.advanceTimersByTimeAsync(100));
};

it("asks once for all the rows and shows a logo or a letter", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ logos: { "Maple Market": "logo-1" } })),
  );
  await show("Maple Market", "harbour Grill", "Maple Market");
  expect(asked()).toEqual([["Maple Market", "harbour Grill"]]);
  expect(host.querySelectorAll("img")).toHaveLength(2);
  expect(host.querySelector("img")!.getAttribute("src")).toBe("/merchant-logos/logo-1");
  // The letter stays until the image is there, and for good if it never is.
  expect(host.textContent).toBe("MHM");
  act(() => void host.querySelector("img")!.dispatchEvent(new Event("load")));
  expect(host.textContent).toBe("HM");
  await show("Maple Market", "harbour Grill");
  expect(fetch).toHaveBeenCalledOnce();
});

it("keeps the letter when asking fails, and asks again later", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
  await show("Cedar Books");
  expect(host.textContent).toBe("C");
  await show();
  await show("Cedar Books");
  expect(fetch).toHaveBeenCalledTimes(2);
});
