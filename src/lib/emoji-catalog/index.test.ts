import { expect, it } from "vitest";
import { isEmoji } from "@/lib/emoji";
import { GROUP_EMOJIS } from "@/lib/groups/group-name";
import { APP_LOCALES } from "@/lib/locale";
import { PERSONAL_EMOJIS } from "@/lib/user/personal-emoji";
import { CATEGORY_EMOJIS, EMOJI_SECTIONS, emojiKey, loadEmoji, searchEmoji } from ".";

const find = async (locale: (typeof APP_LOCALES)[number], query: string) =>
  searchEmoji(await loadEmoji(locale), query).map((entry) => entry.emoji);

it.each(APP_LOCALES)(
  "has the whole catalogue in %s, in forms the server accepts",
  async (locale) => {
    const all = await loadEmoji(locale);
    expect(all.length).toBeGreaterThan(1800);
    expect(new Set(all.map((entry) => entry.emoji)).size).toBe(all.length);
    expect(new Set(all.map((entry) => entry.section))).toEqual(new Set(EMOJI_SECTIONS));
    // PATCH /api/auth/me takes one emoji of up to 16 units.
    expect(all.filter(({ emoji }) => !isEmoji(emoji) || emoji.length > 16)).toEqual([]);
    expect(all.filter(({ name }) => !name)).toEqual([]);
  },
);

it("knows a name for every suggestion", async () => {
  const known = new Set((await loadEmoji("en-CA")).map((entry) => emojiKey(entry.emoji)));
  for (const list of [CATEGORY_EMOJIS, GROUP_EMOJIS, PERSONAL_EMOJIS]) {
    expect(new Set(list).size).toBe(list.length);
    expect(list.filter((emoji) => !known.has(emojiKey(emoji)))).toEqual([]);
  }
});

it("searches by name and related words in the reader's language", async () => {
  expect((await find("en-CA", "pizza"))[0]).toBe("🍕");
  expect(await find("en-CA", "GASOLINE")).toContain("⛽");
  expect(await find("fr-CA", "fusee")).toContain("🚀");
  expect(await find("zh-Hans", "火箭")).toContain("🚀");
  expect(await find("zh-Hant", "火箭")).toContain("🚀");
  expect(await find("en-CA", "zzzz")).toEqual([]);
  expect(await find("en-CA", "  ")).toEqual([]);
});

it("matches the start of words and puts names first", async () => {
  const cars = await find("en-CA", "car");
  expect(cars).toContain("🚗");
  expect(cars).not.toContain("🧣");
  expect((await find("en-CA", "dog"))[0]).toBe("🐕");
});

it("finds an emoji that is pasted in, and budgeting words", async () => {
  expect(await find("en-CA", "🚀")).toEqual(["🚀"]);
  const all = await loadEmoji("en-CA");
  const extra = (emoji: string) => (emoji === "🏠" ? "rent mortgage" : "");
  expect(searchEmoji(all, "mortgage", extra).map((entry) => entry.emoji)).toEqual(["🏠"]);
});
