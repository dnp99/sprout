import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { categories, incomeSources, users } from "@/db/schema";
import { lockUser } from "@/lib/groups/context";
import type { BudgetPlanPatch } from "./validation";

class MissingBudgetRow extends Error {}

/** Save the whole plan or none of it: a half-applied budget would show totals
 *  the user never entered. Returns false (and writes nothing) when a category or
 *  source was deleted, or belongs to someone else. */
export async function saveBudgetPlan(userId: string, plan: BudgetPlanPatch): Promise<boolean> {
  try {
    await getDb().transaction(async (tx) => {
      await lockUser(tx, userId);
      const updatedAt = new Date();
      if (plan.budgetPoolCents !== undefined)
        await tx
          .update(users)
          .set({ budgetPoolCents: plan.budgetPoolCents, updatedAt })
          .where(eq(users.id, userId));
      for (const [id, monthlyBudgetCents] of Object.entries(plan.allocations)) {
        const rows = await tx
          .update(categories)
          .set({ monthlyBudgetCents, updatedAt })
          .where(and(eq(categories.id, id), eq(categories.userId, userId)))
          .returning({ id: categories.id });
        if (!rows.length) throw new MissingBudgetRow();
      }
      for (const [id, expectedMonthlyCents] of Object.entries(plan.expectedIncome)) {
        const rows = await tx
          .update(incomeSources)
          .set({ expectedMonthlyCents, updatedAt })
          .where(and(eq(incomeSources.id, id), eq(incomeSources.userId, userId)))
          .returning({ id: incomeSources.id });
        if (!rows.length) throw new MissingBudgetRow();
      }
      if (plan.newIncomeSources.length)
        await tx
          .insert(incomeSources)
          .values(plan.newIncomeSources.map((source) => ({ ...source, userId })));
    });
    return true;
  } catch (error) {
    if (error instanceof MissingBudgetRow) return false;
    throw error;
  }
}
