import { expect, it } from "vitest";
import { GROUP_NAME_EMOJIS, GROUP_NAME_MAX_LENGTH, insertIntoGroupName } from "./group-name";

it("inserts at the caret and replaces a selection", () => {
  expect(insertIntoGroupName("Maple House", "🏠", 5, 5)).toEqual({
    name: "Maple🏠 House",
    caret: 7,
  });
  expect(insertIntoGroupName("Maple House", "🏠", 0, 5)).toEqual({ name: "🏠 House", caret: 2 });
});

it("refuses an emoji that would pass the limit", () => {
  const full = "a".repeat(GROUP_NAME_MAX_LENGTH - 1);
  expect(insertIntoGroupName(full, "🏠", 0, 0)).toBeNull();
  expect(insertIntoGroupName(full, "🏠", 0, 1)?.name).toHaveLength(GROUP_NAME_MAX_LENGTH);
});

it("offers no duplicate emojis", () => {
  expect(new Set(GROUP_NAME_EMOJIS).size).toBe(GROUP_NAME_EMOJIS.length);
});
