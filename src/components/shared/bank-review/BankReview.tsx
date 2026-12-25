"use client";

import { useCallback, useEffect, useState } from "react";
import { Copy } from "lucide-react";
import { useTranslations } from "next-intl";
import { Modal } from "@/components/ui/overlays";
import { PageAlert } from "@/components/ui/PageAlert";
import { useDesktop } from "@/hooks/useDesktop";
import { answerBankReviewReq, fetchBankReview } from "@/lib/bank-sync/client";
import type { BankReviewAnswer, BankReviewItem } from "@/lib/bank-sync/dto";
import { useStore } from "@/state/store";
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
  const [error, setError] = useState(false);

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

  async function answer(id: string, choice: BankReviewAnswer) {
    setBusy(true);
    setError(false);
    try {
      await answerBankReviewReq(id, choice);
      setItems((all) => all.filter((item) => item.id !== id));
      void refresh();
    } catch {
      setError(true);
    }
    // One answer can change what the others might match.
    await load().catch(() => {});
    setBusy(false);
  }

  if (!shown || !items.length) return null;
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
              {t("error")}
            </p>
          )}
          <ul className="divide-y divide-edge">
            {items.map((item) => (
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
