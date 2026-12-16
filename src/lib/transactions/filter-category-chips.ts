/** A selectable filter category: enough of the tree to group applied chips. */
export interface ChipCategory {
  id: string;
  /** Short name shown on the chip ("Coffee & Tea"). */
  name: string;
  /** Full path used only when two chips would otherwise read the same. */
  path: string;
  parentId?: string | null;
}

/** One applied category chip and the IDs its ✕ removes. */
export interface CategoryChipGroup {
  /** Stable key for the chip (the parent ID for a collapsed group). */
  id: string;
  label: string;
  /** Every selected ID this chip stands for. */
  ids: string[];
  /** True when the chip stands for a parent plus all of its children. */
  whole: boolean;
}

/**
 * Collapse applied category IDs into as few readable chips as possible.
 *
 * Picking a parent in the category rail selects the parent and every child, so
 * listing each ID gave four "Category: Dining …" chips for one choice. A parent
 * whose children are all selected becomes one chip; partial selections keep one
 * chip per category, by short name, falling back to the full path only when two
 * visible chips would share a name. Order follows the first selected member.
 */
export function groupCategoryChips(
  selected: readonly string[],
  categories: readonly ChipCategory[],
): CategoryChipGroup[] {
  const chosen = new Set(selected);
  const byId = new Map(categories.map((c) => [c.id, c]));
  const children = new Map<string, string[]>();
  for (const c of categories)
    if (c.parentId && byId.has(c.parentId))
      children.set(c.parentId, [...(children.get(c.parentId) ?? []), c.id]);

  // A parent collapses only when it and every one of its children are chosen.
  const collapsedParent = new Map<string, string>();
  for (const [parent, kids] of children)
    if (chosen.has(parent) && kids.every((id) => chosen.has(id)))
      for (const id of [parent, ...kids]) collapsedParent.set(id, parent);

  const groups: (CategoryChipGroup & { node?: ChipCategory })[] = [];
  const seen = new Set<string>();
  for (const id of selected) {
    const key = collapsedParent.get(id) ?? id;
    if (seen.has(key)) continue;
    seen.add(key);
    const node = byId.get(key);
    const whole = collapsedParent.has(id);
    groups.push({
      id: key,
      label: node?.name ?? key,
      ids: whole ? [key, ...(children.get(key) ?? [])].filter((c) => chosen.has(c)) : [key],
      whole,
      node,
    });
  }

  const counts = new Map<string, number>();
  for (const g of groups) counts.set(g.label, (counts.get(g.label) ?? 0) + 1);
  return groups.map(({ node, ...g }) => ({
    ...g,
    label: (counts.get(g.label) ?? 0) > 1 && node ? node.path : g.label,
  }));
}

/** Applied IDs left after removing one chip (all members of a collapsed group). */
export function withoutCategoryChip(
  selected: readonly string[],
  chip: CategoryChipGroup,
): string[] {
  const remove = new Set(chip.ids);
  return selected.filter((id) => !remove.has(id));
}
