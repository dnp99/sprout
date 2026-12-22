"use client";
import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { frequentSpots, MIN_VISITS, recentWindow, type FrequentSpot } from "@/lib/places";
import type { Transaction } from "@/lib/types";
import { DashboardCard } from "./DashboardCard";
import { FrequentSpotList } from "./FrequentSpotList";
import { requestSpotsReveal } from "./spots-reveal";

const HOME_SPOTS = 3;

/** Home's short list. Its rolling 30 days ignore the month being viewed. Each
 * Overview holds the result, because an empty one also changes the layout. */
export function useHomeSpots(transactions: Transaction[]) {
  return useMemo(
    () => frequentSpots(transactions, { ...recentWindow(), limit: HOME_SPOTS }),
    [transactions],
  );
}

/** Shows that list for either ledger; Trends has the longer one for a chosen period. */
export function FrequentSpots({
  spots,
  loading,
  groupLedger,
  onSeeAll,
}: {
  spots: FrequentSpot[];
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
          range={t("last30")}
          minVisits={MIN_VISITS}
          groupLedger={groupLedger}
        />
      )}
    </DashboardCard>
  );
}
