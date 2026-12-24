import { expect, it } from "vitest";
import { ledgerInitial } from "./DesktopLedgerIcon";

it("badges a group with its first visible character", () => {
  expect(ledgerInitial("maple House")).toBe("M");
  expect(ledgerInitial("  Ébène")).toBe("É");
  expect(ledgerInitial("🏡 Cabin")).toBe("🏡");
  expect(ledgerInitial("🏖️ Trip")).toBe("🏖️");
  expect(ledgerInitial("👨‍👩‍👧 Family")).toBe("👨‍👩‍👧");
  expect(ledgerInitial("   ")).toBe("?");
});
