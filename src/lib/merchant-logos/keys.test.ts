import { expect, it } from "vitest";
import { logoKeys } from "./keys";

it("finds the store under a note someone added to its name", () => {
  expect(logoKeys("Indigo (birthday)").at(-1)).toBe("INDIGO");
  expect(logoKeys("Corner Bakery - cake for Taylor").at(-1)).toBe("CORNERBAKERY");
  expect(logoKeys("Corner Bakery – cake (Taylor)").at(-1)).toBe("CORNERBAKERY");
});

it("looks up a plain name once, spelled any way", () => {
  expect(logoKeys("Farm Boy")).toEqual(["FARMBOY"]);
  expect(logoKeys("farmboy")).toEqual(["FARMBOY"]);
  // A hyphen inside a name is part of it.
  expect(logoKeys("Petro-Canada")).toHaveLength(1);
});

it("has nothing to look up without a name", () => {
  expect(logoKeys("")).toEqual([]);
  expect(logoKeys("(gift)")).not.toContain("");
});
