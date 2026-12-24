"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useToast } from "@/components/ui/Toast";
import { useFormatters } from "@/i18n/useFormatters";
import type { PersonalShareResult } from "@/lib/group-personal/dto";
import { useStore } from "@/state/store";

/** Plan 036 feedback after a group save touched the member's Personal ledger.
 * Undo removes only the Personal copy — never the group record. */
export function usePersonalShareToast(refreshGroup: () => Promise<void>) {
  const t = useTranslations("groupPersonal");
  const fmt = useFormatters();
  const router = useRouter();
  const { showToast } = useToast();
  const refresh = useStore((s) => s.refresh);
  const deleteTransaction = useStore((s) => s.deleteTransaction);
  const categories = useStore((s) => s.categories);
  const undo = async (id: string) => {
    try {
      await deleteTransaction(id);
    } catch {
      showToast(t("toastUndoFailed"), "error");
      return;
    }
    showToast(t("toastRemoved"));
    // The copy is already gone; a failed refresh only leaves a stale wallet icon.
    await refreshGroup().catch(() => undefined);
  };
  return (result: PersonalShareResult) => {
    // The personal ledger changed underneath the group view; reload it quietly.
    void refresh();
    const amount = fmt.money(result.amountCents);
    if (result.action === "removed") return showToast(t("toastRemoved"));
    if (result.action === "updated") return showToast(t("toastUpdated", { amount }));
    const category = categories.find((c) => c.id === result.categoryId)?.name ?? t("uncategorized");
    const view = { label: t("view"), onClick: () => router.push("/transactions") };
    const id = result.transactionId;
    showToast(
      { title: t("toastAdded"), detail: `${amount} · ${category}` },
      "success",
      id
        ? [
            view,
            {
              label: t("undo"),
              onClick: () => void undo(id),
            },
          ]
        : view,
    );
  };
}
