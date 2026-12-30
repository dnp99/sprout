import { DEFAULT_ENTITY_SYMBOL } from "./entity-symbol-catalog";

/** A stored emoji drawn as an emoji whatever the person's icon setting: for choosing one, and
 * for public pages, which have no settings. Elsewhere use `EntitySymbol`. `size` is the box,
 * which matches the line icons it sits among. */
export function EmojiSymbol({ emoji, size = 18 }: { emoji: string; size?: number }) {
  return (
    <span
      aria-hidden="true"
      className="entity-symbol emoji-glyph"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.9) }}
    >
      {emoji || DEFAULT_ENTITY_SYMBOL}
    </span>
  );
}
