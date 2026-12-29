import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { bankConnections, type BankConnectionRow } from "@/db/schema";
import { merchantKey } from "@/lib/import/normalize";
import { saveLogos } from "@/lib/merchant-logos/repository";
import type { PlaidTransaction } from "./plaid-api";

/** Store key → logo address, only from the accounts and dates the person chose. */
export function logosIn(
  purchases: Iterable<PlaidTransaction>,
  accountIds: ReadonlySet<string | null>,
  startDate: string,
): Map<string, string> {
  const logos = new Map<string, string>();
  for (const { account_id, authorized_date, date, merchant_name, logo_url } of purchases) {
    if (!merchant_name || !logo_url || !accountIds.has(account_id)) continue;
    if ((authorized_date ?? date) < startDate) continue;
    const key = merchantKey(merchant_name);
    if (key && !logos.has(key)) logos.set(key, logo_url);
  }
  return logos;
}

/**
 * After a sync, keep the logos of the stores in it. A bank that synced before logos
 * existed has its history read once more for them, and so does one whose last sync left
 * some out. Never throws: the purchases are already saved, and a letter does without.
 */
export async function keepLogos(
  connection: BankConnectionRow,
  fromSync: ReadonlyMap<string, string>,
  fromHistory: () => Promise<ReadonlyMap<string, string>>,
): Promise<void> {
  try {
    // A first sync is the whole history already.
    const reread = !connection.logosReadAt && !!connection.cursor;
    const complete = await saveLogos(reread ? await fromHistory() : fromSync);
    if (complete === !!connection.logosReadAt) return;
    await getDb()
      .update(bankConnections)
      .set({ logosReadAt: complete ? new Date() : null })
      .where(eq(bankConnections.id, connection.id));
  } catch (error) {
    console.error("Saving store logos failed:", error instanceof Error ? error.name : "");
  }
}
