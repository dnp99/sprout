import { and, eq, sql } from "drizzle-orm";
import { groupIncomeSources } from "@/db/schema";
import type { GroupTx } from "./context";
import { GroupError } from "./validation";

/** Read the shared list only after the caller has authorized group membership. */
export async function listGroupIncomeSources(tx: GroupTx, groupId: string) {
  return tx
    .select({ id: groupIncomeSources.id, name: groupIncomeSources.name })
    .from(groupIncomeSources)
    .where(eq(groupIncomeSources.groupId, groupId))
    .orderBy(groupIncomeSources.name);
}

/** The locked Group mutation reuses an existing name when someone adds it again. */
export async function addGroupIncomeSource(tx: GroupTx, groupId: string, name: string) {
  const [existing] = await tx
    .select({ id: groupIncomeSources.id })
    .from(groupIncomeSources)
    .where(
      and(
        eq(groupIncomeSources.groupId, groupId),
        sql`lower(${groupIncomeSources.name}) = lower(${name})`,
      ),
    );
  if (existing) return existing;
  const [created] = await tx
    .insert(groupIncomeSources)
    .values({ groupId, name })
    .returning({ id: groupIncomeSources.id });
  return created;
}

/** Never associate a record with a source from another group. */
export async function requireGroupIncomeSource(tx: GroupTx, groupId: string, id: string) {
  const [source] = await tx
    .select({ id: groupIncomeSources.id })
    .from(groupIncomeSources)
    .where(and(eq(groupIncomeSources.groupId, groupId), eq(groupIncomeSources.id, id)));
  if (!source) throw new GroupError("Choose an income source from this group.");
}
