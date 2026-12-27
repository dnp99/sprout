import type { GroupCategory } from "./dto";

/** The group category a moved purchase starts with: what the group already uses for
 *  this merchant, else the one named like the person's own category, else none. */
export function moveGroupCategory(
  categories: Pick<GroupCategory, "id" | "name" | "archived">[],
  personalName: string | undefined,
  known: string | undefined,
): string {
  if (known) return known;
  const name = personalName?.trim().toLocaleLowerCase();
  if (!name) return "";
  return (
    categories.find((c) => !c.archived && c.name.trim().toLocaleLowerCase() === name)?.id ?? ""
  );
}
