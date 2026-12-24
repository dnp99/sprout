/** Shapes shared by the bank sync API and the Banks card. No tokens or Plaid ids
 *  for connections ever appear here. */

export interface BankConnection {
  id: string;
  institutionName: string;
  /** "choosing" = signed in at the bank, but accounts were not picked yet. */
  status: "choosing" | "active" | "needs_reconnect";
  startDate: string;
  accounts: { id: string; name: string; mask: string | null }[];
}

export interface BankSyncStatus {
  /** Whether this person may connect. False with connections listed means the
   *  feature was switched off, and only disconnecting is offered. */
  enabled: boolean;
  connections: BankConnection[];
}

export interface BankAccountChoice {
  id: string;
  name: string;
  mask: string | null;
  /** Why it cannot be synced, or null when it can. */
  unavailable: "currency" | "type" | null;
}

export interface BankAccountOptions {
  accounts: BankAccountChoice[];
  today: string;
  /** Plaid was asked for this much history, so nothing earlier can arrive. */
  earliest: string;
}
