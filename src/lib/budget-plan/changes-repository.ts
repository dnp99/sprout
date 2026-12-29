import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { budgetChanges } from "@/db/schema";
import { LIMIT, withAmount, type BudgetChange, type MonthAmount } from "./history";

type Tx = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];
/** What an amount belongs to; `{}` is the limit for all spending. */
type Subject = { categoryId?: string; incomeSourceId?: string };

export async function listBudgetChanges(userId: string): Promise<BudgetChange[]> {
  const rows = await getDb()
    .select()
    .from(budgetChanges)
    .where(eq(budgetChanges.userId, userId))
    .orderBy(asc(budgetChanges.month));
  return rows.map(({ categoryId, incomeSourceId, month, amountCents }) => ({
    subject: categoryId ?? incomeSourceId ?? LIMIT,
    month,
    amountCents,
  }));
}

const of = (userId: string, { categoryId, incomeSourceId }: Subject) =>
  and(
    eq(budgetChanges.userId, userId),
    categoryId ? eq(budgetChanges.categoryId, categoryId) : isNull(budgetChanges.categoryId),
    incomeSourceId
      ? eq(budgetChanges.incomeSourceId, incomeSourceId)
      : isNull(budgetChanges.incomeSourceId),
  );

export async function replaceAmounts(
  tx: Tx,
  userId: string,
  subject: Subject,
  rows: readonly MonthAmount[],
) {
  await tx.delete(budgetChanges).where(of(userId, subject));
  if (rows.length)
    await tx
      .insert(budgetChanges)
      .values(rows.map(({ month, amountCents }) => ({ userId, ...subject, month, amountCents })));
}

/** Save an amount from `month` onward. Returns the current amount, which the caller stores on
 * the subject's own row: totals, reminders and older installed apps read it there. The
 * caller holds the user's lock and has checked that the subject is theirs. */
export async function saveAmount(
  tx: Tx,
  userId: string,
  subject: Subject,
  month: string,
  cents: number,
  currentCents: number,
): Promise<number> {
  const rows = await tx
    .select({ month: budgetChanges.month, amountCents: budgetChanges.amountCents })
    .from(budgetChanges)
    .where(of(userId, subject));
  const next = withAmount(rows, month, cents, currentCents);
  if (next.rows !== rows) await replaceAmounts(tx, userId, subject, next.rows);
  return next.currentCents;
}

/** Every change to these categories, by category. */
export async function categoryAmounts(tx: Tx, userId: string, ids: string[]) {
  const amounts = new Map<string, MonthAmount[]>(ids.map((id) => [id, []]));
  if (!ids.length) return amounts;
  const rows = await tx
    .select()
    .from(budgetChanges)
    .where(and(eq(budgetChanges.userId, userId), inArray(budgetChanges.categoryId, ids)));
  for (const { categoryId, month, amountCents } of rows)
    amounts.get(categoryId!)!.push({ month, amountCents });
  return amounts;
}
