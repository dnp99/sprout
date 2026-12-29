import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string, values?: { count: number }) =>
    values ? `${key} ${values.count}` : key,
}));
vi.mock("@/i18n/useFormatters", () => ({
  useFormatters: () => ({
    locale: "en-CA",
  }),
}));
import { FrequentSpotList } from "./FrequentSpotList";

it("says when there are none, and how a place gets listed", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const host = document.createElement("div");
  const root = createRoot(host);
  act(() => root.render(<FrequentSpotList spots={[]} range="" minVisits={3} />));
  expect([...host.querySelectorAll("p")].map((p) => p.textContent)).toEqual([
    "emptyFrequent",
    "emptyFrequentHow 3",
    "emptyFrequentSkips",
  ]);
  // Home draws the rule instead, one day for each visit needed, and lists no place yet.
  act(() => root.render(<FrequentSpotList spots={[]} illustrated range="" minVisits={3} />));
  expect(host.textContent).toContain("spotsHowDetail 3");
  expect(host.textContent?.match(/☕/g)).toHaveLength(3);
  expect(host.querySelector("button")).toBeNull();
  act(() => root.unmount());
  vi.unstubAllGlobals();
});
