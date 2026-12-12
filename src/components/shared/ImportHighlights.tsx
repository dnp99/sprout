"use client";

import type { ReactNode } from "react";
import {
  ArrowLeftRight,
  CalendarRange,
  CopyX,
  FileSpreadsheet,
  LockOpen,
  Receipt,
  Repeat2,
  Sparkles,
} from "lucide-react";
import { useTranslations } from "next-intl";

/** "Why Sprout" panel on the import upload step: the features that set
 * Sprout's import apart, made scannable. Claims here must stay true to the
 * code: `channelMatch` (WhatsApp/Siri captures reconciled against a bank CSV,
 * see lib/import/reconcile.ts) only exists in the personal ledger, so groups
 * pass `channelMatch={false}` and get the grid without the hero card. */
export function ImportHighlights({ channelMatch = true }: { channelMatch?: boolean }) {
  const t = useTranslations("importer");
  return (
    <section className="rounded-[18px] border border-edge bg-card p-5">
      <h2 className="text-[11px] font-bold uppercase tracking-[.08em] text-muted">
        {t("whyTitle")}
      </h2>
      {channelMatch && (
        <div className="mt-4 rounded-[14px] bg-primary-soft p-4 text-primary-dark">
          <div className="flex items-center gap-3">
            <span className="feature-icon flex h-9 w-9 flex-none items-center justify-center rounded-[10px] bg-card text-primary">
              <CopyX size={18} strokeWidth={2} />
            </span>
            <div className="text-[15px] font-bold tracking-[-.01em]">{t("whyMatchTitle")}</div>
          </div>
          <p className="mt-2 text-[12.5px] font-medium leading-relaxed text-muted">
            {t("whyMatchBody")}
          </p>
        </div>
      )}
      <div className={`${channelMatch ? "mt-2" : "mt-4"} grid grid-cols-2 gap-2`}>
        <HighlightTile
          icon={<Repeat2 size={17} strokeWidth={2} />}
          title={t("whySwitchTitle")}
          body={t("whySwitchBody")}
        />
        <HighlightTile
          icon={<Receipt size={17} strokeWidth={2} />}
          title={t("whyReceiptTitle")}
          body={t("whyReceiptBody")}
        />
        <HighlightTile
          icon={<ArrowLeftRight size={17} strokeWidth={2} />}
          title={t("whyTransferTitle")}
          body={t("whyTransferBody")}
        />
        <HighlightTile
          icon={<Sparkles size={17} strokeWidth={2} />}
          title={t("whyAiTitle")}
          body={t("whyAiBody")}
        />
      </div>
      <div className="mt-4 text-[11.5px] font-semibold text-muted">{t("alsoSupported")}</div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {[t("chipDebitCredit"), t("chipInflowOutflow"), t("chipReimport")].map((chip) => (
          <span
            key={chip}
            className="rounded-full bg-track px-2.5 py-1 text-[11.5px] font-medium text-muted"
          >
            {chip}
          </span>
        ))}
      </div>
    </section>
  );
}

/** Export-tab counterpart: why exporting from Sprout is worry-free. */
export function ExportHighlights() {
  const t = useTranslations("importer");
  return (
    <div className="grid gap-2 sm:grid-cols-3">
      <HighlightTile
        card
        icon={<LockOpen size={17} strokeWidth={2} />}
        title={t("whyOwnTitle")}
        body={t("whyOwnBody")}
      />
      <HighlightTile
        card
        icon={<FileSpreadsheet size={17} strokeWidth={2} />}
        title={t("whyOpenTitle")}
        body={t("whyOpenBody")}
      />
      <HighlightTile
        card
        icon={<CalendarRange size={17} strokeWidth={2} />}
        title={t("whyRangeTitle")}
        body={t("whyRangeBody")}
      />
    </div>
  );
}

/** One feature: tinted icon tile, bold headline, one short line. `card`
 * makes it a standalone elevated card instead of a tile inside a panel. */
function HighlightTile({
  icon,
  title,
  body,
  card = false,
}: {
  icon: ReactNode;
  title: string;
  body: string;
  card?: boolean;
}) {
  return (
    <div className={`rounded-[14px] border border-edge p-3 ${card ? "bg-card" : "bg-bg"}`}>
      <span className="feature-icon flex h-9 w-9 items-center justify-center rounded-[10px] bg-primary-soft text-primary">
        {icon}
      </span>
      <div className="mt-2.5 text-[13.5px] font-bold leading-snug text-ink">{title}</div>
      <div className="mt-1 text-[12px] font-medium leading-snug text-muted">{body}</div>
    </div>
  );
}
