"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { SpendingReportTransactions } from "@/components/shared/SpendingReportTransactions";
import { EntitySymbol } from "@/components/ui/EntitySymbol";
import { useFormatters } from "@/i18n/useFormatters";
import { FrequentSpotExplainer } from "./FrequentSpotExplainer";
import { aboutCents, type FrequentSpot } from "@/lib/places";
import { recordName } from "@/lib/record-name";

/** Home and Trends share these rows. Each opens the exact records it counts:
 * a text search would also catch other places and categories. */
export function FrequentSpotList({
  spots,
  illustrated,
  range,
  minVisits,
  groupLedger,
}: {
  spots: FrequentSpot[];
  /** Home only: with none, a picture explains the rule instead of text. */
  illustrated?: boolean;
  /** The window in words, repeated on the opened list. */
  range: string;
  /** Explained when nothing qualifies. */
  minVisits: number;
  groupLedger?: boolean;
}) {
  const t = useTranslations("overview");
  const fmt = useFormatters();
  const [open, setOpen] = useState<FrequentSpot | null>(null);
  if (!spots.length && illustrated) return <FrequentSpotExplainer visits={minVisits} />;
  if (!spots.length)
    return (
      <div className="space-y-1 py-2 text-body">
        <p className="font-medium text-ink">{t("emptyFrequent")}</p>
        <p className="text-muted">{t("emptyFrequentHow", { count: minVisits })}</p>
        <p className="text-muted">{t("emptyFrequentSkips")}</p>
      </div>
    );
  return (
    <>
      <ul className="divide-y divide-edge">
        {spots.map((spot) => (
          <li key={spot.key}>
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => setOpen(spot)}
              // The hover fill reaches past the text, which stays lined up with the title.
              className="dashboard-merchant-row -mx-2.5 flex min-h-11 w-[calc(100%+20px)] items-center gap-2 rounded-[8px] px-2.5 py-2 text-left"
            >
              <EntitySymbol emoji={spot.emoji} size={16} />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-3 text-body">
                  <span className="min-w-0 truncate font-medium">{recordName(spot.name)}</span>
                  <span className="shrink-0 font-semibold tabular-nums">
                    {fmt.money(spot.cents)}
                  </span>
                </span>
                <span className="block text-meta tabular-nums text-muted">
                  {t.rich("spotDetail", {
                    count: spot.visits,
                    amount: fmt.money(aboutCents(spot.perVisitCents)),
                    date: fmt.shortDate(new Date(`${spot.lastDate}T12:00:00Z`)),
                    // How often is what ranks a place here, so it leads the line.
                    v: (visits) => (
                      <span className="whitespace-nowrap text-body font-semibold text-ink">
                        {visits}
                      </span>
                    ),
                    // A line break never splits one fact in two.
                    n: (fact) => <span className="whitespace-nowrap">{fact}</span>,
                  })}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {open && (
        <SpendingReportTransactions
          title={recordName(open.name)}
          range={range}
          total={fmt.money(open.cents)}
          rows={open.rows}
          groupLedger={groupLedger}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  );
}
