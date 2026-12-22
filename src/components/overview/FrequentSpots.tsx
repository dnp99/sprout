"use client";
import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { frequentSpots, MIN_VISITS, recentWindow } from "@/lib/places";
import type { Transaction } from "@/lib/types";
import { DashboardCard } from "./DashboardCard";
import { FrequentSpotList } from "./FrequentSpotList";
import { requestSpotsReveal } from "./spots-reveal";

const HOME_SPOTS = 3;

/** Home's short list for either ledger. Its rolling 30 days ignore the month
 * being viewed; Trends holds the longer list for a chosen period. */
export function FrequentSpots({
  transactions,
  loading,
  groupLedger,
  onSeeAll,
}: {
  transactions: Transaction[];
  loading: boolean;
  groupLedger?: boolean;
  onSeeAll: () => void;
}) {
  const t = useTranslations("overview");
  const spots = useMemo(
    () => frequentSpots(transactions, { ...recentWindow(), limit: HOME_SPOTS }),
    [transactions],
  );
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
