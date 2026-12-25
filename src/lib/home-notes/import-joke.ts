import { frequentSpots } from "../places";
import type { Category, Transaction } from "../types";
import { isOverBudget } from "./facts";
import { hash } from "./history";
import { isFixedCost, isSensitive } from "./sensitive";

export type ImportedRow = Pick<Transaction, "merchant" | "amountCents" | "occurredAt">;
export interface ImportJoke {
  /** Key in `homeNotes.importLines` or `homeNotes.groupImportLines`. */
  line: string;
  total: number;
  count?: number;
  place?: string;
  category?: string;
}

/** Fewer than this is a correction, not an occasion. */
const MIN_ROWS = 5;
/** A place or category needs this many of the rows before it is worth teasing. */
const MIN_COUNT = 3;
const MIN_CATEGORY_SHARE = 0.25;

const signature = (row: ImportedRow) =>
  `${row.occurredAt.slice(0, 10)}|${row.amountCents}|${row.merchant.trim().toLowerCase()}`;

/** The joke for an import once the person is back on Home. "wait" until every row has
 * a category; null when there is nothing to say. It looks only at the imported rows,
 * as they are now, so categories picked after the import count. */
export function importJoke({
  imported,
  transactions,
  categories,
  budgetCents,
  today,
  seed,
}: {
  imported: ImportedRow[];
  transactions: Transaction[];
  categories: Category[];
  budgetCents: number;
  today: string;
  seed: string;
}): ImportJoke | "wait" | null {
  const wanted = new Map<string, number>();
  for (const row of imported) wanted.set(signature(row), (wanted.get(signature(row)) ?? 0) + 1);
  const rows = transactions.filter((row) => {
    const left = row.groupLink ? 0 : (wanted.get(signature(row)) ?? 0);
    if (left) wanted.set(signature(row), left - 1);
    return left > 0;
  });
  if (rows.length < MIN_ROWS) return null;
  if (rows.some((row) => !row.categoryId && !row.isIncome && !row.excludeFromBudget)) return "wait";

  const total = rows.length;
  const pick = (kind: string, lines: number) =>
    `${kind}${(hash(today + seed + total) % lines) + 1}`;
  const plain = { line: pick("any", 3), total };
  // As with the daily note: nobody over budget wants a joke about spending.
  if (isOverBudget(transactions, today, budgetCents)) return plain;

  const byId = new Map(categories.map((category) => [category.id, category]));
  const isPrivate = (row: Transaction) => {
    const category = row.categoryId ? byId.get(row.categoryId) : undefined;
    const parent = category?.parentId ? byId.get(category.parentId) : undefined;
    return (
      isFixedCost(row.categoryName) ||
      category?.budgetGroup === "fixed" ||
      isSensitive(row.merchant, row.categoryName, parent?.name)
    );
  };
  const jokes: ImportJoke[] = [];
  const spot = frequentSpots(rows, { to: "9999-12-31", limit: total, minVisits: 1 })
    .filter((place) => place.rows.length >= MIN_COUNT && !place.rows.some(isPrivate))
    .sort((a, b) => b.rows.length - a.rows.length)[0];
  if (spot) jokes.push({ line: pick("spot", 4), total, place: spot.name, count: spot.rows.length });

  const counts = new Map<string, Transaction[]>();
  for (const row of rows)
    if (row.categoryId && !row.isIncome && !row.excludeFromBudget)
      counts.set(row.categoryId, [...(counts.get(row.categoryId) ?? []), row]);
  const [top] = [...counts.values()]
    // A merchant can be private inside an ordinary category; its name is never shown.
    .filter((list) => !isPrivate({ ...list[0], merchant: "" }))
    .sort((a, b) => b.length - a.length);
  if (top && top.length >= MIN_COUNT && top.length >= total * MIN_CATEGORY_SHARE)
    jokes.push({
      line: pick("category", 3),
      total,
      category: top[0].categoryName,
      count: top.length,
    });
  return jokes[hash(seed + total) % (jokes.length || 1)] ?? plain;
}
