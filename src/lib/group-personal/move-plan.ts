import type { GroupSnapshot } from "@/lib/groups/dto";
import { moveGroupCategory } from "@/lib/groups/move-category";
import { occurredAtInputValue } from "@/lib/transactions/occurredAt";
import type { Transaction } from "@/lib/types";
import type { MovePurchasesOperation } from "./move-validation";
import { previewExpenseShare } from "./preview";
import type { ShareBasis } from "./share";

/** The group category each purchase starts with; "" where nothing matches. */
export function matchPurchases(
  rows: Transaction[],
  data: GroupSnapshot,
  known: (merchant: string) => { categoryId: string } | undefined,
) {
  return rows.map((row) => ({
    row,
    categoryId: moveGroupCategory(
      data.categories,
      row.categoryId ? row.categoryName : undefined,
      known(row.merchant)?.categoryId,
    ),
  }));
}

/** What a bulk move will send and what Personal keeps, using the share rules the
 *  server applies. `fallbackId` is the category picked for purchases without a match. */
export function planMove(
  matches: ReturnType<typeof matchPurchases>,
  data: GroupSnapshot,
  fallbackId: string,
) {
  const purchases: MovePurchasesOperation["purchases"] = [];
  const basis: ShareBasis = {
    totalCents: 0,
    shareCents: 0,
    refundShareCents: 0,
    weight: 0,
    source: "estimate",
  };
  let notes = 0;
  let notesWithoutShare = 0;
  for (const { row, categoryId: match } of matches) {
    const categoryId = match || fallbackId;
    const cents = Math.abs(row.amountCents);
    const share =
      previewExpenseShare(
        data,
        {
          kind: "expense",
          cents,
          categoryId: categoryId || null,
          payerId: data.group.memberId,
          occurredOn: occurredAtInputValue(row.occurredAt),
          merchant: row.merchant,
        },
        null,
      )?.shareCents ?? 0;
    purchases.push({ id: row.id, categoryId });
    basis.totalCents += cents;
    basis.shareCents += share;
    if (row.note?.trim()) {
      notes += 1;
      if (share <= 0) notesWithoutShare += 1;
    }
  }
  // Categories can split differently, so this is the overall percentage.
  if (basis.totalCents) basis.weight = Math.round((basis.shareCents * 10000) / basis.totalCents);
  return { purchases, basis, notes, notesWithoutShare };
}
