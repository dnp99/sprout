import { createHash } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { groups, groupMembers, groupCategories, groupEntries, groupMutations } from "@/db/schema";
import type { ImportSummary } from "@/lib/import/types";
import { MAX_GROUP_IMPORT_ROWS } from "./import-preview";
import { groupContext, activity, type GroupTx } from "./context";
import { syncGroupPersonal } from "@/lib/group-personal/sync";
import { GroupError, cents, date, id, object, text } from "./validation";

/** Stable UUIDs deduplicate overlapping statements within a group and payer.
 * Re-imports preserve edits/voids; another member importing the same payer's
 * statement cannot duplicate its entries. Source account and occurrence are
 * included by the shared pipeline's externalId, which Review carries unchanged
 * so correcting a merchant or date there still matches the same statement row
 * next time. No schema change is required. */
export function groupImportId(groupId: string, payer: string | null, externalId: string) {
  const hash = createHash("sha256")
    .update(JSON.stringify(["group-import", groupId, payer, externalId]))
    .digest("hex");
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-8${hash.slice(13, 16)}-a${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}

/** One reviewed row. It has been edited on the client, so nothing is trusted. */
function parseRow(value: unknown) {
  const row = object(value);
  if (typeof row.sourceId !== "string" || !/^[0-9a-f]{32}$/.test(row.sourceId))
    throw new GroupError("Reload and review this file again.");
  if (row.kind !== "expense" && row.kind !== "income")
    throw new GroupError("Only expenses and income can be imported.");
  const magnitude = cents(Math.abs(Number(row.amountCents)));
  const amountCents = row.kind === "expense" ? -magnitude : magnitude;
  if (row.amountCents !== amountCents)
    throw new GroupError("The amount does not match the transaction type.");
  const categoryId = row.categoryId == null ? null : id(row.categoryId);
  if (categoryId && row.kind === "income")
    throw new GroupError("Income cannot have an expense category.");
  return {
    sourceId: row.sourceId,
    kind: row.kind,
    amountCents,
    merchant: text(row.merchant),
    occurredOn: date(row.occurredAt),
    note: row.note == null ? "" : text(row.note, 500, false),
    categoryId,
    aiSuggested: row.aiSuggested === true && categoryId !== null,
  };
}

/** The final import takes the rows the member reviewed, never the CSV. */
export function parseGroupImport(value: unknown) {
  const body = object(value);
  if (!Array.isArray(body.rows) || !body.rows.length)
    throw new GroupError("Review the rows before importing.");
  if (body.rows.length > MAX_GROUP_IMPORT_ROWS)
    throw new GroupError("Import at most 5,000 rows per file.");
  if (!Number.isSafeInteger(body.revision) || Number(body.revision) < 0)
    throw new GroupError("Reload this group.");
  if (typeof body.settlement !== "boolean") throw new GroupError("Check import options.");
  const rows = body.rows.map((row, index) => {
    try {
      return parseRow(row);
    } catch (error) {
      throw new GroupError(
        `Row ${index + 1}: ${error instanceof Error ? error.message : "Invalid row."}`,
      );
    }
  });
  if (new Set(rows.map((row) => row.sourceId)).size !== rows.length)
    throw new GroupError("Reload and review this file again.");
  // Only reported back in the summary; the file itself stays on the client.
  const skipped = Number.isSafeInteger(body.skipped) ? Number(body.skipped) : 0;
  return {
    rows,
    skipped: Math.min(Math.max(skipped, 0), MAX_GROUP_IMPORT_ROWS),
    key: id(body.mutationId),
    revision: Number(body.revision),
    payer: body.payerId === null ? null : id(body.payerId),
    settlement: body.settlement,
    digest: createHash("sha256").update(JSON.stringify(body)).digest("hex"),
  };
}
type Input = ReturnType<typeof parseGroupImport>;
async function receipt(tx: GroupTx, groupId: string, actorId: string, input: Input) {
  const [row] = await tx
    .select()
    .from(groupMutations)
    .where(
      and(
        eq(groupMutations.groupId, groupId),
        eq(groupMutations.actorId, actorId),
        eq(groupMutations.key, input.key),
      ),
    );
  if (row && row.payloadHash !== input.digest)
    throw new GroupError("This import identifier was already used.", 409);
  return row?.result as ImportSummary | undefined;
}

/** Null is Shared funds; anyone else must still be an active member. */
export async function requireImportPayer(tx: GroupTx, groupId: string, payerId: string | null) {
  if (!payerId) return;
  const [payer] = await tx
    .select({ id: groupMembers.id })
    .from(groupMembers)
    .where(
      and(
        eq(groupMembers.groupId, groupId),
        eq(groupMembers.id, payerId),
        eq(groupMembers.status, "active"),
      ),
    );
  if (!payer) throw new GroupError("Choose a current group payer.");
}

/** Save reviewed rows atomically. Categories and AI were settled in the preview,
 * so everything here runs under the write lock: retry receipt, archive/revision,
 * payer and category ownership, entries, personal shares, activity. */
export async function importGroup(
  userId: string,
  groupId: string,
  input: Input,
): Promise<ImportSummary> {
  return getDb().transaction(async (tx) => {
    const { group, actor } = await groupContext(tx, userId, groupId, true);
    const previous = await receipt(tx, groupId, actor.id, input);
    if (previous) return previous;
    if (group.archivedAt) throw new GroupError("This group is archived and read-only.", 409);
    if (group.revision !== input.revision)
      throw new GroupError("Someone changed this group. Review the rows, then import again.", 409);
    await requireImportPayer(tx, groupId, input.payer);
    const active = new Set(
      (
        await tx
          .select({ id: groupCategories.id })
          .from(groupCategories)
          .where(and(eq(groupCategories.groupId, groupId), eq(groupCategories.archived, false)))
      ).map((category) => category.id),
    );
    const unknown = input.rows.findIndex((row) => row.categoryId && !active.has(row.categoryId));
    if (unknown >= 0) throw new GroupError(`Row ${unknown + 1}: Choose an active group category.`);
    const existing = new Set(
      (
        await tx
          .select({ id: groupEntries.id })
          .from(groupEntries)
          .where(eq(groupEntries.groupId, groupId))
      ).map((r) => r.id),
    );
    const fresh = input.rows
      .map((row) => ({ ...row, entryId: groupImportId(groupId, input.payer, row.sourceId) }))
      .filter((row) => !existing.has(row.entryId));
    const values = fresh.map((row) => ({
      id: row.entryId,
      groupId,
      authorId: actor.id,
      payerId: input.payer,
      categoryId: row.categoryId,
      kind: row.kind,
      amountCents: row.amountCents,
      merchant: row.merchant,
      note: row.note,
      occurredOn: row.occurredOn,
      settlement: row.kind === "expense" && input.payer !== null,
      splitMethod: "equal",
    }));
    for (let offset = 0; offset < values.length; offset += 250) {
      const chunk = values.slice(offset, offset + 250);
      await tx.insert(groupEntries).values(chunk);
    }
    await syncGroupPersonal(tx, group, actor, { newEntryIds: values.map((v) => v.id) });
    const summary: ImportSummary = {
      imported: values.length,
      excluded: input.skipped,
      uncategorized: values.filter((r) => r.kind === "expense" && !r.categoryId).length,
      reconciled: input.rows.length - values.length,
      accounts: 0,
      aiCategorized: fresh.filter((row) => row.aiSuggested).length,
    };
    await activity(tx, groupId, actor.id, "imported", groupId, {
      ...summary,
      payerId: input.payer,
      settlement: input.settlement,
      splitMethod: group.splitMethod,
    });
    await tx.insert(groupMutations).values({
      groupId,
      actorId: actor.id,
      key: input.key,
      payloadHash: input.digest,
      result: summary,
    });
    await tx
      .update(groups)
      .set({ revision: group.revision + 1, updatedAt: new Date() })
      .where(eq(groups.id, groupId));
    return summary;
  });
}
