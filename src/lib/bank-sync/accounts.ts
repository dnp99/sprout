import { shiftCalendarDate } from "@/lib/calendar";
import { isIsoDay } from "@/lib/date-picker";
import type { BankAccountChoice } from "./dto";
import { HISTORY_DAYS, type PlaidAccount } from "./plaid-api";

/** Everyday spending accounts. Loans and investments move money in ways the
 *  ledger does not model, so they would distort budgets. */
const SYNCABLE_TYPES = new Set(["depository", "credit"]);

/** What identifies an account across sign-ins, because Plaid gives it a new id for
 *  each one. Always compared within one bank. */
export type AccountIdentity = Pick<PlaidAccount, "name" | "type" | "mask">;

/** `connected` holds the accounts this person already syncs at the same bank. A second
 *  copy would report every purchase again under other ids, and count it twice. */
export function toChoice(
  account: PlaidAccount,
  connected: readonly AccountIdentity[] = [],
): BankAccountChoice {
  return {
    id: account.account_id,
    name: account.name,
    mask: account.mask,
    unavailable: !SYNCABLE_TYPES.has(account.type)
      ? "type"
      : // Sprout displays CAD only; an unstated currency is not assumed to be CAD.
        account.balances.iso_currency_code !== "CAD"
        ? "currency"
        : connected.some(
              ({ name, type, mask }) =>
                name === account.name && type === account.type && mask === account.mask,
            )
          ? "connected"
          : null,
  };
}

/** Far enough ahead to begin fresh next month, near enough to catch a mistyped year. */
const MAX_DAYS_AHEAD = 90;

export function earliestStart(today: string): string {
  return shiftCalendarDate(today, -HISTORY_DAYS);
}

export function latestStart(today: string): string {
  return shiftCalendarDate(today, MAX_DAYS_AHEAD);
}

/** The accounts someone picked, or null when the request is not a valid choice.
 *  Checked against Plaid's own list, never against what the browser claims. */
export function pickAccounts(
  offered: PlaidAccount[],
  chosenIds: unknown,
  connected: readonly AccountIdentity[] = [],
): PlaidAccount[] | null {
  if (!Array.isArray(chosenIds) || chosenIds.length === 0) return null;
  const chosen = new Set(chosenIds);
  const picked = offered.filter(
    (a) => chosen.has(a.account_id) && !toChoice(a, connected).unavailable,
  );
  return picked.length === chosen.size ? picked : null;
}

export function isValidStart(value: unknown, today: string): value is string {
  return (
    typeof value === "string" &&
    isIsoDay(value) &&
    value >= earliestStart(today) &&
    value <= latestStart(today)
  );
}
