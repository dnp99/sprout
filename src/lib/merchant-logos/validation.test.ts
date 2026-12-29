import { expect, it } from "vitest";
import { MAX_NAMES, parseLogoNames } from "./validation";

it("takes a list of names and nothing else", () => {
  expect(parseLogoNames({ names: ["Maple Market", "Maple Market"] })).toEqual(["Maple Market"]);
  for (const body of [null, {}, { names: "x" }, { names: [1] }, { names: ["x".repeat(501)] }])
    expect(parseLogoNames(body)).toBeNull();
  expect(parseLogoNames({ names: Array(MAX_NAMES + 1).fill("x") })).toBeNull();
});
