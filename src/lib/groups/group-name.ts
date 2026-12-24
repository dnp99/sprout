import { firstGrapheme, isEmoji } from "@/lib/emoji";

/** Limit for the words of a group name, counted in UTF-16 units like `maxLength`. */
export const GROUP_NAME_MAX_LENGTH = 50;
/** The stored value also carries the icon and a space; the allowance fits long joined
 * emojis such as families, so choosing an icon never shortens the name. */
export const GROUP_STORED_NAME_MAX_LENGTH = GROUP_NAME_MAX_LENGTH + 17;

/** Shown for groups without an emoji. Never stored, so such names stay untouched. */
export const DEFAULT_GROUP_EMOJI = "👥";

/** Suggestions for a group's icon. This is not a whitelist: a name that starts with
 * any other emoji, typed from a keyboard, uses that one. */
export const GROUP_EMOJIS = [
  DEFAULT_GROUP_EMOJI,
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

/** A leading emoji is the group's icon; the rest is its name. Both live in
 * `groups.name`, so invitations and notifications carry the icon too. An emoji with
 * nothing after it stays the name, because a group must have one to be read out. */
export function splitGroupName(stored: string): { emoji: string | null; label: string } {
  const name = stored.trim();
  const first = firstGrapheme(name);
  const label = name.slice(first.length).trim();
  return isEmoji(first) && label ? { emoji: first, label } : { emoji: null, label: name };
}

/** Inverse of `splitGroupName`. A blank label stays blank so it is still rejected. */
export function joinGroupName(emoji: string | null, label: string): string {
  return emoji && label.trim() ? `${emoji} ${label}` : label;
}
