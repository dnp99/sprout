import { DEFAULT_CATEGORIES } from "@/lib/auth/defaultCategories";

/** How much of the shared starter tree a new ledger gets. Simple is part of Detailed, so
 *  "Apply default categories" can add the rest later without creating duplicates. */
export const CATEGORY_SETS = ["simple", "detailed"] as const;
export type CategorySet = (typeof CATEGORY_SETS)[number];

export const isCategorySet = (value: unknown): value is CategorySet =>
  (CATEGORY_SETS as readonly unknown[]).includes(value);

/** The six CSV preset targets (KEY_TO_NAME) must stay in this list, or imports into a Simple
 *  ledger would arrive uncategorized. */
const SIMPLE_NAMES: ReadonlySet<string> = new Set([
  "Housing",
  "Groceries",
  "Dining",
  "Transportation",
  "Shopping",
  "Healthcare",
  "Fun",
  "Travel",
  "Apps & Subs",
  "Other Expenses",
]);

export const defaultCategories = (set: CategorySet) =>
  set === "detailed"
    ? DEFAULT_CATEGORIES
    : DEFAULT_CATEGORIES.filter(({ name }) => SIMPLE_NAMES.has(name)).map((category) => ({
        ...category,
        children: [],
      }));

/** What accounts started with before the two-level tree. */
const LEGACY_NAMES = ["Bills & rent", "Groceries", "Dining out", "Shopping", "Transport", "Fun"];

export interface StarterRow {
  id: string;
  parentId: string | null;
  name: string;
  monthlyBudgetCents: number;
  createdAt: Date;
  updatedAt: Date;
}

/** Whether these are still exactly the categories the account was created with. Every edit
 *  moves `updatedAt`; an added, deleted or moved category changes the paths. */
export function isUntouchedStarter(rows: readonly StarterRow[]): boolean {
  if (
    rows.some(
      (row) => row.monthlyBudgetCents || row.updatedAt.getTime() !== row.createdAt.getTime(),
    )
  )
    return false;
  const names = new Map(rows.map((row) => [row.id, row.name]));
  const paths = rows
    .map((row) => (row.parentId ? `${names.get(row.parentId)} / ${row.name}` : row.name))
    .sort();
  const full = DEFAULT_CATEGORIES.flatMap(({ name, children }) => [
    name,
    ...children.map((child) => `${name} / ${child.name}`),
  ]);
  return [full, LEGACY_NAMES].some(
    (starter) => [...starter].sort().join("\n") === paths.join("\n"),
  );
}
