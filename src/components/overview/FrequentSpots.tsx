"use client";
import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { SkeletonRows } from "@/components/ui/Skeleton";
import {
  frequentSpots,
  MIN_VISITS,
  placesVisitedOnce,
  recentWindow,
  type FrequentSpot,
} from "@/lib/places";
import type { Transaction } from "@/lib/types";
import { DashboardCard } from "./DashboardCard";
import { FrequentSpotList } from "./FrequentSpotList";
import { requestSpotsReveal } from "./spots-reveal";

const HOME_SPOTS = 3;

interface HomeSpots {
  spots: FrequentSpot[];
  /** Places one visit short, shown only while nothing is frequent yet. */
  once: FrequentSpot[];
}

/** Home's short list. Its rolling 30 days ignore the month being viewed. */
export function useHomeSpots(transactions: Transaction[]): HomeSpots {
  return useMemo(() => {
    const window = { ...recentWindow(), limit: HOME_SPOTS };
    const spots = frequentSpots(transactions, window);
    return { spots, once: spots.length ? [] : placesVisitedOnce(transactions, window) };
  }, [transactions]);
}

/** Shows that list for either ledger; Trends has the longer one for a chosen period. */
export function FrequentSpots({
  home: { spots, once },
  loading,
  groupLedger,
  onSeeAll,
}: {
  home: HomeSpots;
  loading: boolean;
  groupLedger?: boolean;
  onSeeAll: () => void;
}) {
  const t = useTranslations("overview");
  return (
    <DashboardCard
      title={t("frequentSpots")}
      subtitle={t("last30")}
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
          once={once}
          range={t("last30")}
          minVisits={MIN_VISITS}
          groupLedger={groupLedger}
        />
      )}
    </DashboardCard>
  );
}
