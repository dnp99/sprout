import { GroupError, id, object } from "@/lib/groups/validation";

/** One save's worth, like the group's own bulk actions. */
export const MAX_MOVE_PURCHASES = 200;

export type MovePurchasesOperation = {
  type: "movePurchases";
  /** Only what the person decides: amount, date and merchant are read from the
   *  purchase itself, so the group records exactly what leaves Personal. */
  purchases: { id: string; categoryId: string }[];
  /** The author's "Add my share to Personal" choice for all of them. Omitted when
   *  their group settings hide the option. */
  personalShare?: { enabled: boolean };
};

export function parseMovePurchases(body: Record<string, unknown>): MovePurchasesOperation {
  const { purchases: rows, personalShare } = body;
  if (!Array.isArray(rows) || !rows.length || rows.length > MAX_MOVE_PURCHASES)
    throw new GroupError(`Choose 1–${MAX_MOVE_PURCHASES} purchases.`);
  const purchases = rows.map((value) => {
    const row = object(value);
    return { id: id(row.id), categoryId: id(row.categoryId) };
  });
  if (new Set(purchases.map((row) => row.id)).size !== purchases.length)
    throw new GroupError("Duplicate purchase.");
  if (personalShare === undefined) return { type: "movePurchases", purchases };
  const { enabled } = object(personalShare);
  if (typeof enabled !== "boolean") throw new GroupError("Invalid option.");
  return { type: "movePurchases", purchases, personalShare: { enabled } };
}
