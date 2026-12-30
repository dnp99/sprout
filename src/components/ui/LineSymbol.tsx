import { Tag } from "lucide-react";
import { entitySymbolForKey } from "./entity-symbol-catalog";

/** A line icon for Sprout's own fixed marks: the wordmark, loading, empty and help
 * screens. Icons that people choose go through `EntitySymbol`, which draws them with this
 * for people who prefer line icons. */
export function LineSymbol({ emoji, size = 18 }: { emoji: string; size?: number }) {
  const Icon = entitySymbolForKey(emoji)?.Icon ?? Tag;
  return (
    <span aria-hidden="true" className="entity-symbol">
      <Icon className="entity-symbol-icon" size={size} strokeWidth={2} />
    </span>
  );
}
