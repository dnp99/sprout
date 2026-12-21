/** Keep the larger budget region in the cool family so an account with many
 * flexible categories does not accidentally become a mostly-peach workspace.
 * Group budgets have a section per parent category; singling one of many out
 * would look meaningful, so they all use the cool surface. */
export function cozyBudgetSurface(
  groups: readonly { id: string; rowCount: number }[],
  id: string,
): "mint" | "peach" {
  if (groups.length > 2) return "mint";
  const dominant = [...groups].sort((a, b) => b.rowCount - a.rowCount)[0];
  return dominant?.id === id ? "mint" : "peach";
}

/** Two cool companions per warm card echo Overview without rigid columns. */
export function cozyPanelSurface(index: number): "mint" | "peach" | "sky" {
  return (["mint", "peach", "sky"] as const)[index % 3];
}
