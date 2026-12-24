/** Search narrows visible results, never the user's accumulated selection. */
export function hiddenSelectionCount(selectedIds: Iterable<string>, visibleIds: Iterable<string>) {
  const visible = new Set(visibleIds);
  return [...new Set(selectedIds)].filter((id) => !visible.has(id)).length;
}

/** A header checkbox: clears its records when all are selected, else completes them. */
export function toggleSelection(selected: ReadonlySet<string>, ids: readonly string[]) {
  const next = new Set(selected);
  if (ids.every((id) => next.has(id))) ids.forEach((id) => next.delete(id));
  else ids.forEach((id) => next.add(id));
  return next;
}
