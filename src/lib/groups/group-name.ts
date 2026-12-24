/** Counted in UTF-16 units, like the server check and the input's `maxLength`. */
export const GROUP_NAME_MAX_LENGTH = 50;

/** Suggestions for naming a shared ledger. This is not a whitelist: any emoji typed
 * from a keyboard is equally valid, because the emoji is ordinary name text. */
export const GROUP_NAME_EMOJIS = [
  // Home and people
  ..."🏠 🏡 🏢 🛋️ 🔑 🤝 👫 👯 💑 💍 👶 🎓".split(" "),
  // Travel and outdoors
  ..."✈️ 🚗 🚐 🚆 🚢 🏖️ 🏝️ 🏕️ 🏔️ 🎿 🗺️ 🌍".split(" "),
  // Food and celebrations
  ..."🍕 🍔 🍜 🍣 🍳 🛒 ☕ 🍻 🍷 🎂 🎉 🎁".split(" "),
  // Activities
  ..."⚽ 🏀 🎾 🏒 🚴 💪 🎮 🎲 🎬 🎵 🎨 📚".split(" "),
  // Animals, nature and seasons
  ..."🐶 🐱 🐻 🦊 🐼 🐸 🌱 🍁 🌸 🌈 ☀️ ❄️".split(" "),
  // Money and symbols
  ..."💰 💼 🎯 🚀 🔥 ⭐ ✨ 🍀 ❤️ 💙 💚 💜".split(" "),
];

/** Replace the selected range, as typing would. Returns null when the result would
 * exceed the limit, since `maxLength` does not guard changes made from code. */
export function insertIntoGroupName(name: string, emoji: string, start: number, end: number) {
  const next = name.slice(0, start) + emoji + name.slice(end);
  if (next.length > GROUP_NAME_MAX_LENGTH) return null;
  return { name: next, caret: start + emoji.length };
}
