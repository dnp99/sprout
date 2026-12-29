import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { categories, incomeSources, users } from "@/db/schema";
import { lockUser } from "@/lib/groups/context";
import { saveAmount } from "./changes-repository";
import type { BudgetPlanPatch } from "./validation";

class MissingBudgetRow extends Error {}

/** Save the whole plan or none of it: a half-applied budget would show totals
 *  the user never entered. Amounts count from `month` onward. Returns false (and writes
 *  nothing) when a category or source was deleted, or belongs to someone else. */
export async function saveBudgetPlan(
  userId: string,
  plan: BudgetPlanPatch,
  month: string,
): Promise<boolean> {
  try {
    await getDb().transaction(async (tx) => {
      const user = await lockUser(tx, userId);
      const updatedAt = new Date();
      if (plan.budgetPoolCents !== undefined) {
        const budgetPoolCents = await saveAmount(
          tx,
          userId,
          {},
          month,
          plan.budgetPoolCents,
          user.budgetPoolCents,
        );
        await tx.update(users).set({ budgetPoolCents, updatedAt }).where(eq(users.id, userId));
      }
      for (const [id, cents] of Object.entries(plan.allocations)) {
        const own = and(eq(categories.id, id), eq(categories.userId, userId));
        const [row] = await tx.select().from(categories).where(own);
        if (!row) throw new MissingBudgetRow();
        const monthlyBudgetCents = await saveAmount(
          tx,
          userId,
          { categoryId: id },
          month,
          cents,
          row.monthlyBudgetCents,
        );
        await tx.update(categories).set({ monthlyBudgetCents, updatedAt }).where(own);
      }
      for (const [id, cents] of Object.entries(plan.expectedIncome)) {
        const own = and(eq(incomeSources.id, id), eq(incomeSources.userId, userId));
        const [row] = await tx.select().from(incomeSources).where(own);
        if (!row) throw new MissingBudgetRow();
        const expectedMonthlyCents = await saveAmount(
          tx,
          userId,
          { incomeSourceId: id },
          month,
          cents,
          row.expectedMonthlyCents,
        );
        await tx.update(incomeSources).set({ expectedMonthlyCents, updatedAt }).where(own);
      }
      for (const source of plan.newIncomeSources) {
        const [row] = await tx
          .insert(incomeSources)
          .values({ ...source, userId })
          .returning({ id: incomeSources.id });
        await saveAmount(
          tx,
          userId,
          { incomeSourceId: row.id },
          month,
          source.expectedMonthlyCents,
          0,
        );
      }
    });
    return true;
  } catch (error) {
    if (error instanceof MissingBudgetRow) return false;
    throw error;
  }
}
