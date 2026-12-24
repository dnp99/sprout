import { shiftCalendarDate } from "@/lib/calendar";
import { isIsoDay } from "@/lib/date-picker";
import type { BankAccountChoice } from "./dto";
import { HISTORY_DAYS, type PlaidAccount } from "./plaid-api";

/** Everyday spending accounts. Loans and investments move money in ways the
 *  ledger does not model, so they would distort budgets. */
const SYNCABLE_TYPES = new Set(["depository", "credit"]);

export function toChoice(account: PlaidAccount): BankAccountChoice {
  return {
    id: account.account_id,
    name: account.name,
    mask: account.mask,
    unavailable: !SYNCABLE_TYPES.has(account.type)
      ? "type"
      : // Sprout displays CAD only; an unstated currency is not assumed to be CAD.
        account.balances.iso_currency_code !== "CAD"
        ? "currency"
        : null,
  };
}

export function earliestStart(today: string): string {
  return shiftCalendarDate(today, -HISTORY_DAYS);
}

/** The accounts someone picked, or null when the request is not a valid choice.
 *  Checked against Plaid's own list, never against what the browser claims. */
export function pickAccounts(offered: PlaidAccount[], chosenIds: unknown): PlaidAccount[] | null {
  if (!Array.isArray(chosenIds) || chosenIds.length === 0) return null;
  const chosen = new Set(chosenIds);
  const picked = offered.filter((a) => chosen.has(a.account_id) && !toChoice(a).unavailable);
  return picked.length === chosen.size ? picked : null;
}

export function isValidStart(value: unknown, today: string): value is string {
  return (
    typeof value === "string" && isIsoDay(value) && value >= earliestStart(today) && value <= today
  );
}
