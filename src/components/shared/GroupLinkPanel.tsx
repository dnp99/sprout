"use client";

import { RefreshCw, Wallet } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useToast } from "@/components/ui/Toast";
import { useFormatters } from "@/i18n/useFormatters";
import type { TransactionGroupLink } from "@/lib/group-personal/dto";
import { groupFetch } from "@/state/groups";
import { useStore } from "@/state/store";

/** Plan 036: read-only "From group" detail for a linked group share in the
 * Personal edit form, with the detach warning and Re-sync for hand-edited copies. */
export function GroupLinkPanel({
  transactionId,
  link,
  handEdited,
  onResynced,
}: {
  transactionId: string;
  link: TransactionGroupLink;
  /** True while the draft's amount or date differs from the saved copy. */
  handEdited: boolean;
  onResynced: () => void;
}) {
  const t = useTranslations("groupPersonal");
  const fmt = useFormatters();
  const { showToast } = useToast();
  const refresh = useStore((s) => s.refresh);
  const [busy, setBusy] = useState(false);
  const { basis } = link;
  const percent = new Intl.NumberFormat(fmt.locale, {
    style: "percent",
    maximumFractionDigits: 2,
  }).format(basis.weight / 10000);
  const row = (label: string, cents: number) => (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-muted">{label}</dt>
      <dd className="tabular-nums text-ink">{fmt.money(cents)}</dd>
    </div>
  );
  return (
    <section data-group-link="" className="rounded-[14px] border border-edge bg-card p-3 text-sm">
      <h3 className="flex items-center gap-2 font-semibold text-ink">
        <Wallet size={15} strokeWidth={2} aria-hidden className="text-primary" />
        {t("fromGroup", { group: link.groupName ?? t("formerGroup") })}
      </h3>
      <dl className="mt-2 grid gap-1 text-xs">
        {row(t("fullAmount"), basis.totalCents)}
        {row(t("yourShare", { percent }), basis.shareCents)}
        {basis.refundShareCents > 0 && row(t("refunds"), -basis.refundShareCents)}
      </dl>
      {link.detached ? (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-muted">{t("detached")}</span>
          {link.groupId && (
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await groupFetch(`/api/group-personal/${transactionId}/resync`, {});
                  await refresh();
                  showToast(t("resynced"));
                  onResynced();
                } catch (e) {
                  showToast(e instanceof Error ? e.message : t("resync"), "error");
                } finally {
                  setBusy(false);
                }
              }}
              className="inline-flex min-h-11 items-center gap-2 rounded-[10px] border border-edge bg-card px-3 text-[12.5px] font-semibold text-ink hover:bg-track disabled:opacity-50"
            >
              <RefreshCw size={14} strokeWidth={2} aria-hidden />
              {t("resync")}
            </button>
          )}
        </div>
      ) : (
        handEdited && (
          <p role="status" className="mt-2 text-xs text-muted">
            {t("detachWarning")}
          </p>
        )
      )}
    </section>
  );
}
