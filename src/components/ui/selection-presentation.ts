/** Internal visual vocabulary shared by tabs, filters and navigation. Domain
 * wrappers may choose a preset, but never own selected/focus/radius classes. */
export interface SelectionPresentation {
  shape?: "pill" | "rounded";
  /** `slim` is compact with a thinner look on phones; taps still get 44px. */
  size?: "slim" | "compact" | "regular";
  /** `titles` stands in for a dialog's heading: words alone, the chosen one in full ink. */
  appearance?: "standard" | "calendar" | "surface" | "choices" | "titles";
}

export function selectionPresentation({
  shape,
  size = "regular",
  appearance = "standard",
}: SelectionPresentation = {}) {
  return { "data-shape": shape, "data-size": size, "data-appearance": appearance };
}
