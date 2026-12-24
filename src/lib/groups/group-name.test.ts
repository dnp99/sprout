import { expect, it } from "vitest";
import {
  GROUP_EMOJIS,
  GROUP_NAME_MAX_LENGTH,
  GROUP_STORED_NAME_MAX_LENGTH,
  joinGroupName,
  splitGroupName,
} from "./group-name";

it.each([
  ["🏠 Maple House", "🏠", "Maple House"],
  ["🏖️Beach Trip", "🏖️", "Beach Trip"],
  ["👨‍👩‍👧 Family", "👨‍👩‍👧", "Family"],
  ["🇨🇦 Canada", "🇨🇦", "Canada"],
  ["Maple House 🎉", null, "Maple House 🎉"],
  ["2026 Trip", null, "2026 Trip"],
  ["🏠", null, "🏠"],
  ["", null, ""],
])("reads the icon and name from %j", (stored, emoji, label) => {
  expect(splitGroupName(stored)).toEqual({ emoji, label });
});

it("restores what it joined and keeps a blank name blank", () => {
  expect(splitGroupName(joinGroupName("🏖️", "Beach Trip"))).toEqual({
    emoji: "🏖️",
    label: "Beach Trip",
  });
  expect(joinGroupName(null, "Maple House")).toBe("Maple House");
  expect(joinGroupName("🏠", "  ").trim()).toBe("");
});

it("offers unique icons that all read back and fit beside the longest name", () => {
  expect(new Set(GROUP_EMOJIS).size).toBe(GROUP_EMOJIS.length);
  for (const emoji of GROUP_EMOJIS) {
    const stored = joinGroupName(emoji, "a".repeat(GROUP_NAME_MAX_LENGTH));
    expect(splitGroupName(stored).emoji).toBe(emoji);
    expect(stored.length).toBeLessThanOrEqual(GROUP_STORED_NAME_MAX_LENGTH);
  }
});
