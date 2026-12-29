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
  once,
  range,
  minVisits,
  groupLedger,
}: {
  spots: FrequentSpot[];
  /** Home only: places one visit short, listed while there are no frequent ones. */
  once?: FrequentSpot[];
  /** The window in words, repeated on the opened list. */
  range: string;
  /** Explained when nothing qualifies. */
  minVisits: number;
  groupLedger?: boolean;
}) {
  const t = useTranslations("overview");
  const fmt = useFormatters();
  const [open, setOpen] = useState<FrequentSpot | null>(null);
  const almost = !spots.length && !!once?.length;
  if (!spots.length && once && !almost) return <FrequentSpotExplainer visits={minVisits} />;
  if (!spots.length && !almost)
    return (
      <div className="space-y-1 py-2 text-body">
        <p className="font-medium text-ink">{t("emptyFrequent")}</p>
        <p className="text-muted">{t("emptyFrequentHow", { count: minVisits })}</p>
        <p className="text-muted">{t("emptyFrequentSkips")}</p>
      </div>
    );
  return (
    <>
      {almost && <p className="mb-1 text-body text-muted">{t("spotsOnce")}</p>}
      <ul className="divide-y divide-edge">
        {(almost ? once : spots).map((spot) => (
          <li key={spot.key}>
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => setOpen(spot)}
              className="dashboard-merchant-row flex min-h-11 w-full items-center gap-2 rounded-[8px] py-2 text-left"
            >
              <EntitySymbol emoji={spot.emoji} size={16} />
              {almost ? (
                <OneVisit spot={spot} needed={minVisits} />
              ) : (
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
              )}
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

/** One filled dot for the day visited, and an open one for the day still missing. */
function OneVisit({ spot, needed }: { spot: FrequentSpot; needed: number }) {
  const t = useTranslations("overview");
  const fmt = useFormatters();
  return (
    <>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-body font-medium">{recordName(spot.name)}</span>
        <span className="block text-meta text-muted">
          {fmt.shortDate(new Date(`${spot.lastDate}T12:00:00Z`))}
        </span>
      </span>
      <span
        role="img"
        aria-label={t("spotDays", { count: spot.visits, needed })}
        className="flex shrink-0 gap-1.5"
      >
        {Array.from({ length: needed }, (_, day) => (
          <span
            key={day}
            className={`h-3 w-3 rounded-full ${day < spot.visits ? "bg-primary" : "border-[1.5px] border-dashed border-muted"}`}
          />
        ))}
      </span>
    </>
  );
}
