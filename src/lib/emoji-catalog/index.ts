import type { AppLocale } from "@/lib/locale";

export const EMOJI_SECTIONS = [
  "people",
  "nature",
  "food",
  "activities",
  "travel",
  "objects",
  "symbols",
  "flags",
] as const;
export type EmojiSection = (typeof EMOJI_SECTIONS)[number];

/** Emoji, its name, search words and section, as built by scripts/build-emoji-data.mjs. */
type Row = [emoji: string, name: string, words: string, section: EmojiSection];

export interface EmojiEntry {
  emoji: string;
  name: string;
  words: string;
  section: EmojiSection;
}

/** Offered first for categories, income sources and businesses. */
export const CATEGORY_EMOJIS = [
  ..."🏷️ 🏠 🔑 💡 🔥 💧 📶 📱".split(" "),
  ..."🛒 🍽️ 🍔 ☕ 🍷 🚗 ⛽ 🅿️".split(" "),
  ..."🚌 🚕 ✈️ 🏨 🛍️ 👕 💄 💻".split(" "),
  ..."🎬 🎮 🎵 💪 🩺 💊 🦷 🛡️".split(" "),
  ..."🎓 📚 👶 🐶 🎁 💝 🔧 🛋️".split(" "),
  ..."💼 💰 💳 🏦 🧾 📈 🔁 ❤️".split(" "),
];

// Written out so each language becomes its own file, fetched only when needed.
const files: Record<AppLocale, () => Promise<{ default: unknown }>> = {
  "en-CA": () => import("./data/en-CA.json"),
  "fr-CA": () => import("./data/fr-CA.json"),
  "zh-Hans": () => import("./data/zh-Hans.json"),
  "zh-Hant": () => import("./data/zh-Hant.json"),
};
const loaded = new Map<AppLocale, Promise<EmojiEntry[]>>();

/** Every emoji in the reader's language. A failed download is not remembered, so
 *  opening the picker again retries it. */
export function loadEmoji(locale: AppLocale): Promise<EmojiEntry[]> {
  let request = loaded.get(locale);
  if (!request) {
    request = files[locale]().then((file) =>
      (file.default as Row[]).map(([emoji, name, words, section]) => ({
        emoji,
        name,
        words,
        section,
      })),
    );
    loaded.set(locale, request);
    request.catch(() => loaded.delete(locale));
  }
  return request;
}

/** Records made elsewhere may leave out the invisible "show in colour" mark. */
export const emojiKey = (emoji: string) => emoji.replace(/\uFE0F/g, "");

const plain = (text: string) =>
  text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/** Every typed word must begin a word of the emoji's name or search words, so "car"
 *  finds 🚗 but not a scarf. Chinese has no spaces, so there a match anywhere counts.
 *  Matches on the name come first. `extra` adds words, such as budgeting terms. */
export function searchEmoji(
  entries: readonly EmojiEntry[],
  query: string,
  extra: (emoji: string) => string = () => "",
): EmojiEntry[] {
  const wanted = plain(query);
  if (!wanted)
    return entries.some((entry) => entry.emoji === query.trim())
      ? entries.filter((entry) => entry.emoji === query.trim())
      : [];
  const terms = wanted.split(" ");
  const has = (text: string, term: string) =>
    /\p{Script=Han}/u.test(term) ? text.includes(term) : ` ${text}`.includes(` ${term}`);
  return entries
    .flatMap((entry) => {
      const name = plain(entry.name);
      const all = `${name} ${plain(entry.words)} ${plain(extra(entry.emoji))}`;
      if (!terms.every((term) => has(all, term))) return [];
      const rank =
        name === wanted
          ? 0
          : name.startsWith(wanted)
            ? 1
            : terms.every((term) => has(name, term))
              ? 2
              : 3;
      return [{ entry, rank }];
    })
    .sort((a, b) => a.rank - b.rank)
    .map(({ entry }) => entry);
}
