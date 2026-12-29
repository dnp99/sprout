import type {
  BankAccountOptions,
  BankGroupItem,
  BankPendingItem,
  BankReviewAnswer,
  BankReviewCovered,
  BankReviewItem,
  BankSyncStatus,
} from "./dto";

/** Browser calls for the Accounts page. Failures carry no server wording: the page
 *  shows its own translated message for each action. */
async function call<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(`/api/bank-sync${path}`, {
    method,
    ...(body === undefined
      ? {}
      : { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
  });
  if (!response.ok) throw new Error(`Bank sync request failed (${response.status})`);
  return response.json();
}

export const fetchBankSync = () => call<BankSyncStatus>("");

export const createLinkTokenReq = (locale: string) =>
  call<{ linkToken: string }>("/link-token", "POST", { locale });

export const startConnectionReq = (publicToken: string) =>
  call<{ id: string }>("/connections", "POST", { publicToken, balances: true });

/** Agree to balances for the banks connected before Sprout saved them. */
export const showBalancesReq = () => call<{ ok: true }>("/balances", "POST");

export const createReconnectTokenReq = (id: string, locale: string) =>
  call<{ linkToken: string }>(`/connections/${id}/reconnect`, "POST", { locale });

export const finishReconnectReq = (id: string) =>
  call<{ ok: true }>(`/connections/${id}/reconnect`, "PUT");

export const fetchBankAccounts = (id: string) =>
  call<BankAccountOptions>(`/connections/${id}/accounts`);

export const finishConnectionReq = (id: string, accountIds: string[], startDate: string) =>
  call<{ ok: true }>(`/connections/${id}/accounts`, "POST", { accountIds, startDate });

export const disconnectBankReq = (id: string) => call<{ ok: true }>(`/connections/${id}`, "DELETE");

export const fetchBankPending = () => call<{ items: BankPendingItem[] }>("/pending");

export const fetchGroupPurchases = () => call<{ items: BankGroupItem[] }>("/group-purchases");

export const fetchBankReview = () => call<{ items: BankReviewItem[] }>("/review");

export const answerCoveredReq = (covered: BankReviewCovered[]) =>
  call<{ failed: number }>("/review", "POST", { covered });

export const answerBankReviewReq = (id: string, answer: BankReviewAnswer) =>
  call<{ ok: true }>(`/review/${id}`, "POST", answer);
