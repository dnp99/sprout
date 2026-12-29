"use client";
import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { useFormatters } from "@/i18n/useFormatters";
import { frequentSpots, MIN_VISITS, monthWindow, type FrequentSpot } from "@/lib/places";
import type { Transaction } from "@/lib/types";
import { DashboardCard } from "./DashboardCard";
import { FrequentSpotList } from "./FrequentSpotList";
import { requestSpotsReveal } from "./spots-reveal";

const HOME_SPOTS = 3;

/** Home's short list, for the month being viewed like the rest of the page. */
export function useHomeSpots(transactions: Transaction[], month: string): FrequentSpot[] {
  return useMemo(
    () => frequentSpots(transactions, { ...monthWindow(month), limit: HOME_SPOTS }),
    [transactions, month],
  );
}

/** Shows that list for either ledger; Trends has the longer one for a chosen period. */
export function FrequentSpots({
  home: spots,
  month,
  loading,
  groupLedger,
  onSeeAll,
}: {
  home: FrequentSpot[];
  /** YYYY-MM */
  month: string;
  loading: boolean;
  groupLedger?: boolean;
  onSeeAll: () => void;
}) {
  const t = useTranslations("overview");
  const range = useFormatters().monthKey(month);
  return (
    <DashboardCard
      title={t("frequentSpots")}
      subtitle={range}
      action={
        !loading &&
        spots.length > 0 && (
          <button
            type="button"
            onClick={() => {
              requestSpotsReveal();
              onSeeAll();
            }}
            className="dashboard-text-link"
          >
            {t("seeAllSpots")}
          </button>
        )
      }
    >
      {loading ? (
        <SkeletonRows rows={HOME_SPOTS} />
      ) : (
        <FrequentSpotList
          spots={spots}
          illustrated
          range={range}
          minVisits={MIN_VISITS}
          groupLedger={groupLedger}
        />
      )}
    </DashboardCard>
  );
}
