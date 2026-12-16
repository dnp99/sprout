import { expect, it } from "vitest";
import { parseNoticeIds, parsePersonalPrefs } from "./validation";

const uuid = "8f14e45f-ceea-4e7a-9f5b-1a2b3c4d5e6f";

it("parses prefs and rejects non-boolean flags", () => {
  expect(parsePersonalPrefs({ showOption: true, lastChecked: false, addFromOthers: true })).toEqual(
    { showOption: true, lastChecked: false, addFromOthers: true, defaultCategoryId: null },
  );
  expect(() =>
    parsePersonalPrefs({ showOption: "yes", lastChecked: true, addFromOthers: true }),
  ).toThrow();
  expect(
    parsePersonalPrefs({
      showOption: true,
      lastChecked: true,
      addFromOthers: false,
      defaultCategoryId: uuid,
    }).defaultCategoryId,
  ).toBe(uuid);
});

it("bounds notice ids", () => {
  expect(parseNoticeIds({ ids: [uuid] })).toEqual([uuid]);
  expect(() => parseNoticeIds({ ids: Array(51).fill(uuid) })).toThrow();
  expect(() => parseNoticeIds({ ids: ["nope"] })).toThrow();
});
