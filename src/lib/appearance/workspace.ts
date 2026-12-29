/** Two cool companions per warm card echo Overview without rigid columns. */
export function cozyPanelSurface(index: number): "mint" | "peach" | "sky" {
  return (["mint", "peach", "sky"] as const)[index % 3];
}
