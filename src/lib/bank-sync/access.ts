import { bankSyncConfig, type BankSyncConfig } from "./config";

/**
 * The private beta gate. Returns the config only for an invited person, so a
 * caller cannot reach Plaid without passing this check.
 *
 * People are listed by user id, not email: Sprout does not verify email
 * addresses, so anyone could sign up with, or switch to, an invited address.
 * An empty list means nobody, never everybody.
 */
export function bankSyncFor(userId: string): BankSyncConfig | null {
  const invited = (process.env.BANK_SYNC_BETA_USER_IDS ?? "")
    .split(",")
    .map((id) => id.trim().toLowerCase())
    .filter(Boolean);
  return invited.includes(userId.toLowerCase()) ? bankSyncConfig() : null;
}
