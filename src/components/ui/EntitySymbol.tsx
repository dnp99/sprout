import type { CSSProperties } from "react";
import { Tag } from "lucide-react";
import { entitySymbolForKey } from "./entity-symbol-catalog";

/** Shared presentation for categories, income, goals and business identities.
 * Uses currentColor in every palette; emoji remain storage keys only. */
export function EntitySymbol({
  emoji,
  color,
  size = 18,
}: {
  emoji: string;
  color?: string;
  size?: number;
}) {
  const Icon = entitySymbolForKey(emoji)?.Icon ?? Tag;
  return (
    <span
      aria-hidden="true"
      className="entity-symbol"
      style={color ? ({ "--entity-accent": color } as CSSProperties) : undefined}
    >
      <Icon className="entity-symbol-icon" size={size} strokeWidth={2} />
    </span>
  );
}
