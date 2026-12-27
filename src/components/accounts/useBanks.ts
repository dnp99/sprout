"use client";
import { useCallback, useEffect, useState } from "react";
import { useLocale } from "next-intl";
import {
  createLinkTokenReq,
  createReconnectTokenReq,
  disconnectBankReq,
  finishReconnectReq,
  showBalancesReq,
  startConnectionReq,
} from "@/lib/bank-sync/client";
import type { AppLocale } from "@/lib/locale";
import { openPlaidLink, takeBankReturn, type BankReturn } from "./plaid-link";

export type BankError = "errConnect" | "errReconnect" | "errDisconnect" | "errBalances";

/** Connecting, reconnecting and disconnecting a bank. `reload` refreshes what is shown
 *  after each. Use it in the visible layout only: it also continues a sign-in that
 *  finished on the bank's own site. */
export function useBanks(reload: () => Promise<void>) {
  const locale = useLocale() as AppLocale;
  const [busy, setBusy] = useState<"connect" | "other" | null>(null);
  const [error, setError] = useState<BankError | null>(null);

  const run = useCallback(
    async (kind: "connect" | "other", failure: BankError, action: () => Promise<void>) => {
      setBusy(kind);
      setError(null);
      try {
        await action();
        return true;
      } catch {
        setError(failure);
        return false;
      } finally {
        setBusy(null);
      }
    },
    [],
  );

  /** `resume` continues a sign-in that took place on the bank's own site. */
  const connect = useCallback(
    (resume?: BankReturn) =>
      run("connect", "errConnect", async () => {
        const token = resume?.token ?? (await createLinkTokenReq(locale)).linkToken;
        const publicToken = await openPlaidLink(token, resume?.receivedRedirectUri);
        if (!publicToken) return;
        await startConnectionReq(publicToken);
        await reload();
      }),
    [locale, reload, run],
  );

  /** Signs in again to a bank already connected, which keeps everything about it. */
  const reconnect = useCallback(
    (id: string, resume?: BankReturn) =>
      run("other", "errReconnect", async () => {
        const token = resume?.token ?? (await createReconnectTokenReq(id, locale)).linkToken;
        if (!(await openPlaidLink(token, resume?.receivedRedirectUri, id))) return;
        await finishReconnectReq(id);
        await reload();
      }),
    [locale, reload, run],
  );

  /** Throws when it fails, for a caller with its own message. */
  const cancel = useCallback(
    async (id: string) => {
      await disconnectBankReq(id);
      await reload();
    },
    [reload],
  );
  /** Resolves to whether it worked. */
  const disconnect = (id: string) => run("other", "errDisconnect", () => cancel(id));

  const showBalances = () =>
    run("other", "errBalances", async () => {
      await showBalancesReq();
      await reload();
    });

  useEffect(() => {
    const resume = takeBankReturn();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- continues once, on return
    if (resume?.reconnectId) void reconnect(resume.reconnectId, resume);
    else if (resume) void connect(resume);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once on mount
  }, []);

  return { busy, error, connect, reconnect, cancel, disconnect, showBalances };
}
