import { expect, it } from "vitest";
import { resolveTransactionIcon, toPreferences } from "./preferences";

it("keeps each layout's own transaction icon until one is chosen for both", () => {
  expect(resolveTransactionIcon(null, true)).toBe("store");
  expect(resolveTransactionIcon(undefined, false)).toBe("category");
  expect(resolveTransactionIcon("store", false)).toBe("store");
  expect(resolveTransactionIcon("category", true)).toBe("category");
});

it("reads stored choices, treating unknown ones as never chosen", () => {
  expect(
    toPreferences({
      visualTheme: "retired",
      colorMode: "system",
      categoryIcons: "line",
      transactionIcon: null,
      language: "de-DE",
    }),
  ).toEqual({
    visualTheme: null,
    colorMode: "system",
    categoryIcons: "line",
    transactionIcon: null,
    language: null,
  });
});
