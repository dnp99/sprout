/** Shown until someone picks their own, and never stored: a null column means this. */
export const DEFAULT_PERSONAL_EMOJI = "👤";

/** Suggestions for the Personal space's icon. */
export const PERSONAL_EMOJIS = [
  DEFAULT_PERSONAL_EMOJI,
  ..."🧑 👩 👨 👧 👦 🧒 🧓 👵 👴 👱 🧔 🧕".split(" "),
  ..."👳 👲 👸 🤴 🧑‍🎓 👩‍🎓 👨‍🎓 🧑‍💻 👩‍💻 👨‍💻 🧑‍🍳 🧑‍🎨".split(" "),
  ..."🧑‍🚀 🦸 🧙 🧚 🥷 🤠 😀 😎 🤓 🥳 🤖 👻".split(" "),
  ..."🐶 🐱 🐻 🦊 🐼 🐸 🌱 🌸 ⭐ 🔥 🌈 ❤️".split(" "),
];
