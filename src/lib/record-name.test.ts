import { describe, expect, it } from "vitest";
import { recordName } from "./record-name";

describe("recordName", () => {
  it("capitalizes only the first letter", () => {
    expect(recordName("coffee")).toBe("Coffee");
    expect(recordName("gift card Jing")).toBe("Gift card Jing");
    expect(recordName("Humber parking")).toBe("Humber parking");
  });

  it("leaves the rest of the name as typed", () => {
    expect(recordName("costco GAS")).toBe("Costco GAS");
  });

  it("handles accents, caseless scripts, numbers and empty names", () => {
    expect(recordName("épicerie", "fr-CA")).toBe("Épicerie");
    expect(recordName("咖啡")).toBe("咖啡");
    expect(recordName("7-eleven")).toBe("7-eleven");
    expect(recordName("")).toBe("");
  });
});
