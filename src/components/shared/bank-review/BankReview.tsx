"use client";

import { useCallback, useEffect, useState } from "react";
import { Copy } from "lucide-react";
import { useTranslations } from "next-intl";
import { Modal } from "@/components/ui/overlays";
import { PageAlert } from "@/components/ui/PageAlert";
import { useDesktop } from "@/hooks/useDesktop";
import { answerBankReviewReq, answerCoveredReq, fetchBankReview } from "@/lib/bank-sync/client";
import { MAX_COVERED, type BankReviewItem } from "@/lib/bank-sync/dto";
import { useStore } from "@/state/store";
import { BankReviewLikely } from "./BankReviewLikely";
import { BankReviewQuestion } from "./BankReviewQuestion";

/** "Check these" (plan 040): an alert on Personal's Home and Transactions while bank
 *  transactions need an answer, which opens the list. Shows nothing otherwise. */
export function BankReview({
  mobile = false,
  className = "",
}: {
  mobile?: boolean;
  className?: string;
}) {
  const t = useTranslations("bankReview");
  const userId = useStore((s) => s.user.id);
  const refresh = useStore((s) => s.refresh);
  // Phone and desktop layouts are both mounted; only the visible one should ask.
  const shown = useDesktop() !== mobile;
  const [items, setItems] = useState<BankReviewItem[]>([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { items } = await fetchBankReview();
    setItems(items);
    if (!items.length) setOpen(false);
  }, []);

  useEffect(() => {
    if (!userId || !shown) return;
    let live = true;
    // A failed load stays silent: most people have no bank connected.
    fetchBankReview()
      .then((result) => live && setItems(result.items))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [userId, shown]);

  /** `save` returns what to tell the person, if part of it was not saved. */
  async function submit(save: () => Promise<string | null>) {
    setBusy(true);
    setError(null);
    try {
      setError(await save());
      void refresh();
    } catch {
      setError(t("error"));
    }
    // One answer can change what the others might match.
    await load().catch(() => {});
    setBusy(false);
  }

  const answer = (id: string, choice: Parameters<typeof answerBankReviewReq>[1]) =>
    submit(async () => {
      await answerBankReviewReq(id, choice);
      setItems((all) => all.filter((item) => item.id !== id));
      return null;
    });
  const answerTogether = (covered: BankReviewItem[]) =>
    submit(async () => {
      const { failed } = await answerCoveredReq(
        covered.map(({ id, matches }) => ({ id, matchId: matches[0].id })),
      );
      return failed ? t("someFailed", { count: failed }) : null;
    });

  if (!shown || !items.length) return null;
  const clear = items.filter((item) => item.clear).slice(0, MAX_COVERED);
  // One alone is quicker to answer the usual way.
  const likely = clear.length > 1 ? clear : [];
  const single = items.filter((item) => !likely.includes(item));
  return (
    <div className={className}>
      <PageAlert
        icon={Copy}
        title={t("title")}
        detail={t("waiting", { count: items.length })}
        action={t("review")}
        onClick={() => setOpen(true)}
      />
      {open && (
        <Modal title={t("title")} width={480} onClose={() => setOpen(false)}>
          {error && (
            <p role="alert" className="mb-3 text-body text-danger">
              {error}
            </p>
          )}
          {likely.length > 0 && (
            <BankReviewLikely
              items={likely}
              busy={busy}
              onCovered={(covered) => void answerTogether(covered)}
              onKeep={(id) => void answer(id, { action: "keep" })}
            />
          )}
          {likely.length > 0 && single.length > 0 && (
            <h3 className="mb-3 mt-6 text-body font-semibold text-ink">
              {t("oneByOne", { count: single.length })}
            </h3>
          )}
          <ul className="divide-y divide-edge">
            {single.map((item) => (
              <li key={item.id} className="py-4 first:pt-0 last:pb-0">
                <BankReviewQuestion
                  item={item}
                  busy={busy}
                  onAnswer={(choice) => void answer(item.id, choice)}
                />
              </li>
            ))}
          </ul>
        </Modal>
      )}
    </div>
  );
}
