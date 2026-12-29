import { DEFAULT_ENTITY_SYMBOL } from "./entity-symbol-catalog";

/** The emoji someone chose for a category, income source, goal or business. Hidden
 * from assistive technology: the name is always beside it. `size` is the box, which
 * matches the line icons it sits among. */
export function EntitySymbol({ emoji, size = 18 }: { emoji: string; size?: number }) {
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
