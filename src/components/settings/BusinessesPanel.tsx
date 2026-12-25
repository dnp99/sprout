"use client";

import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useShallow } from "zustand/react/shallow";
import { businessMonthActivity } from "@/lib/businesses/activity";
import { currentMonthKey } from "@/lib/trends";
import { useStore } from "@/state/store";
import { BusinessForm } from "./businesses/BusinessForm";
import { BusinessRow } from "./businesses/BusinessRow";

/** Manage cross-cutting business labels. A business is deliberately independent
 * from categories and income sources: it can be assigned to either type of
 * transaction without changing the user's personal budget structure. */
export function BusinessesPanel() {
  const { businesses, transactions, loading } = useStore(
    useShallow((s) => ({
      businesses: s.businesses,
      transactions: s.transactions,
      loading: s.transactionsLoading,
    })),
  );
  const t = useTranslations("settingsPage.businesses");
  const [adding, setAdding] = useState(false);
  // Closing the form puts keyboard focus back on the button that opened it.
  const [closed, setClosed] = useState(false);
  const activity = useMemo(
    () => businessMonthActivity(transactions, currentMonthKey()),
    [transactions],
  );
  const close = () => {
    setAdding(false);
    setClosed(true);
  };

  return (
    <section
      data-cozy-surface="mint"
      className="rounded-[14px] border border-edge bg-card p-4 sm:p-5"
    >
      <h2 className="text-[16px] font-bold text-ink">{t("title")}</h2>
      <p className="mt-1 text-body text-muted">{t("intro")}</p>

      {businesses.length > 0 && (
        <ul className="mt-3">
          {businesses.map((business) => (
            <BusinessRow
              key={business.id}
              business={business}
              month={activity.get(business.id)}
              // Tagged records with none loaded means the ledger isn't here, not a quiet month.
              known={!loading && (transactions.length > 0 || !business.transactionCount)}
            />
          ))}
        </ul>
      )}

      <div className="mt-3 border-t border-edge pt-4">
        {adding ? (
          <BusinessForm onDone={close} />
        ) : (
          <>
            {businesses.length === 0 && <p className="mb-3 text-body text-muted">{t("empty")}</p>}
            <button
              type="button"
              autoFocus={closed}
              onClick={() => setAdding(true)}
              className="action-button inline-flex min-h-11 items-center gap-1.5 rounded-[10px] bg-primary px-4 text-[12.5px] font-semibold text-onprimary"
            >
              <Plus size={15} strokeWidth={2} aria-hidden="true" /> {t("add")}
            </button>
          </>
        )}
      </div>
    </section>
  );
}
