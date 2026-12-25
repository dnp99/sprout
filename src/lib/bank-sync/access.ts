import { hasFeature } from "@/lib/feature-flags/repository";
import { bankSyncConfig, type BankSyncConfig } from "./config";

/**
 * The gate for connecting and syncing. Returns the config only when the
 * `bank_sync` flag is on for this person, so a caller cannot reach Plaid without
 * passing it.
 *
 * Ending access is the exception: disconnecting and account deletion use
 * `bankSyncConfig()` directly, because switching the feature off must not trap
 * someone with a connected bank.
 */
export async function bankSyncFor(userId: string): Promise<BankSyncConfig | null> {
  return (await hasFeature("bank_sync", userId)) ? bankSyncConfig() : null;
}
