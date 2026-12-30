"use client";
import { useCategoryIcons } from "@/state/provider";
import { EmojiSymbol } from "./EmojiSymbol";
import { DEFAULT_ENTITY_SYMBOL, entitySymbolForKey } from "./entity-symbol-catalog";
import { LineSymbol } from "./LineSymbol";

/** The icon of a category, income source, goal or business: its emoji, or the matching line
 * icon for people who chose those in Appearance. An emoji without one stays an emoji, since a
 * shared stand-in would make different categories look the same. Hidden from assistive
 * technology: the name is always beside it. */
export function EntitySymbol({ emoji, size = 18 }: { emoji: string; size?: number }) {
  const line = useCategoryIcons() === "line";
  const key = emoji || DEFAULT_ENTITY_SYMBOL;
  return line && entitySymbolForKey(key) ? (
    <LineSymbol emoji={key} size={size} />
  ) : (
    <EmojiSymbol emoji={key} size={size} />
  );
}
