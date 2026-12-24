const EMOJI = /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20E3/u;

/** First visible character. Emojis such as 🏖️ span several code points, and taking
 * only the first would show a different or monochrome symbol. */
export function firstGrapheme(text: string): string {
  return new Intl.Segmenter().segment(text)[Symbol.iterator]().next().value?.segment ?? "";
}

/** Exactly one emoji, however many code points it is made of. */
export function isEmoji(text: string): boolean {
  return EMOJI.test(text) && firstGrapheme(text) === text;
}
