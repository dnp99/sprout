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
    shortDate: (date: Date) => date.toISOString().slice(5, 10),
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
  // Home lists places one visit short, or draws how it works when there are none.
  const spot = { key: "a", name: "harbour cafe", emoji: "☕", cents: 900, visits: 1 };
  const once = [{ ...spot, perVisitCents: 900, lastDate: "2026-06-05", rows: [] }];
  act(() => root.render(<FrequentSpotList spots={[]} once={once} range="" minVisits={2} />));
  expect(host.querySelector("button")?.textContent).toContain("Harbour cafe06-05");
  expect(host.querySelector('[role="img"]')?.children).toHaveLength(2);
  act(() => root.render(<FrequentSpotList spots={[]} once={[]} range="" minVisits={2} />));
  expect(host.textContent).toContain("spotsHowTitle 2");
  act(() => root.unmount());
  vi.unstubAllGlobals();
});
