import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { DesktopLedgerEyebrow } from "./DesktopLedgerIcon";

vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("@/state/store", () => ({
  useStore: (select: (state: unknown) => unknown) => select({ user: { personalEmoji: null } }),
}));

const read = (element: React.ReactElement) => {
  const host = document.createElement("div");
  host.innerHTML = renderToStaticMarkup(element);
  return [
    host.querySelector("[data-ledger-emoji]")?.textContent,
    host.querySelector(".ledger-name")?.textContent,
  ];
};

it("shows the same emoji as the switcher, defaults included, and never repeats it", () => {
  expect(read(<DesktopLedgerEyebrow group name="Maple House" />)).toEqual(["👥", "Maple House"]);
  expect(read(<DesktopLedgerEyebrow group name="🏖️ Beach Trip" />)).toEqual(["🏖️", "Beach Trip"]);
  expect(read(<DesktopLedgerEyebrow />)).toEqual(["👤", "personal"]);
});
