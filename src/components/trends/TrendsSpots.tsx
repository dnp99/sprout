"use client";

import { useEffect, useMemo, useRef } from "react";
import { useTranslations } from "next-intl";
import { FrequentSpotList } from "@/components/overview/FrequentSpotList";
import { takeSpotsReveal } from "@/components/overview/spots-reveal";
import { localCalendarDate } from "@/lib/calendar";
import type { SpendingRecord } from "@/lib/overview-insights";
import { frequentSpots, minVisitsFor } from "@/lib/places";
import { scrollPageTo } from "@/lib/scroll-page-to";
import { trendsCard } from "./trends-ui";

const TRENDS_SPOTS = 10;

/** Frequent spots for the period and filters Trends is showing. */
export function TrendsSpots({
  rows,
  range,
  months,
  groupLedger,
}: {
  rows: SpendingRecord[];
  range: string;
  /** Length of the period, which sets how many visits count as frequent. */
  months: number;
  groupLedger: boolean;
}) {
  const t = useTranslations("overview");
  const card = useRef<HTMLElement>(null);
  const minVisits = minVisitsFor(months);
  const spots = useMemo(
    () => frequentSpots(rows, { to: localCalendarDate(), limit: TRENDS_SPOTS, minVisits }),
    [rows, minVisits],
  );
  useEffect(() => {
    if (!takeSpotsReveal()) return;
    // The page resets its own scroll position first when it opens.
    requestAnimationFrame(() => {
      if (!card.current) return;
      scrollPageTo(card.current);
      card.current.focus({ preventScroll: true });
    });
  }, []);
  return (
    <section
      ref={card}
      tabIndex={-1}
      aria-label={t("frequentSpots")}
      className={`${trendsCard} scroll-mt-20 outline-none`}
    >
      <h2 className="text-body font-semibold text-ink">{t("frequentSpots")}</h2>
      <p className="mb-1 mt-1 text-meta text-muted">
        {range} · {t("minVisits", { count: minVisits })}
      </p>
      <FrequentSpotList
        spots={spots}
        range={range}
        minVisits={minVisits}
        groupLedger={groupLedger}
      />
    </section>
  );
}
