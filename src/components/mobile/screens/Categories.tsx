"use client";
import { Tabs, TabList, TabPanel } from "@/components/ui/Tabs";
import { openPersonalSettings } from "@/components/settings/open-settings";
import { BudgetAddAction } from "@/components/shared/BudgetAddAction";
import { AddCategoryForm } from "@/components/shared/AddCategoryForm";
import { BudgetSections } from "@/components/shared/budget-tracking/BudgetSections";
import { MonthlyBudgetCard } from "@/components/shared/budget-tracking/MonthlyBudgetCard";
import { Modal } from "@/components/ui/overlays";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { IncomeSourcesBudgetPanel } from "@/components/shared/IncomeSourcesBudgetPanel";
import { useMonthBudget } from "@/hooks/useMonthBudget";
import { buildBudgetTrackingView } from "@/lib/budget-view";
import { resolveViewMonth } from "@/lib/trends";
import { useStore } from "@/state/store";
import { useShallow } from "zustand/react/shallow";
import { useFormatters } from "@/i18n/useFormatters";
import { useTranslations } from "next-intl";

/** Mobile Budget tab — month-aware budget tracking with grouped category rows.
 *  Editing stays in the shared budget sheet so the main screen can focus on
 *  planned/spent/left status for the selected month. */
export function Categories() {
  const t = useTranslations("budget");
  const fmt = useFormatters();
  const router = useRouter();
  const { categories, recurring, transactions, viewMonthKey, openCategory, goMobile, set } =
    useStore(
      useShallow((s) => ({
        categories: s.categories,
        recurring: s.recurring,
        transactions: s.transactions,
        viewMonthKey: s.viewMonthKey,
        openCategory: s.openCategory,
        goMobile: s.goMobile,
        set: s.set,
      })),
    );
  const [addingCategory, setAddingCategory] = useState(false);
  const [tab, setTab] = useState<"expenses" | "income">("expenses");

  const monthKey = resolveViewMonth(viewMonthKey, transactions);
  const { poolCents, budgets } = useMonthBudget(monthKey);
  const view = useMemo(
    () =>
      buildBudgetTrackingView({
        totalBudgetCents: poolCents,
        budgets,
        categories,
        recurring,
        transactions,
        monthKey,
        labels: { fixed: t("fixed"), flexible: t("flexible") },
      }),
    [poolCents, budgets, categories, recurring, transactions, monthKey, t],
  );

  return (
    <Tabs value={tab} onChange={setTab} stabilize>
      <div className="px-4 pb-8 pt-1.5">
        {addingCategory && (
          <Modal title={t("addCategory")} onClose={() => setAddingCategory(false)}>
            <div className="mt-3">
              <AddCategoryForm month={monthKey} onDone={() => setAddingCategory(false)} />
            </div>
          </Modal>
        )}
        <div className="mb-3">
          <MonthlyBudgetCard
            compact
            view={view}
            monthLabel={fmt.monthKey(monthKey)}
            onEdit={() => goMobile("budget")}
          />
        </div>
        <TabList
          label="Budget type"
          options={[
            { value: "expenses", label: t("expenses") },
            { value: "income", label: t("income") },
          ]}
          className="mb-3 w-full"
          shape="rounded"
        />
        <TabPanel values={["expenses", "income"]}>
          {tab === "income" ? (
            <IncomeSourcesBudgetPanel monthKey={monthKey} compact />
          ) : (
            <>
              <div className="mt-4">
                <BudgetSections
                  compact
                  monthKey={monthKey}
                  ledger="personal"
                  groups={view.groups}
                  onOpen={openCategory}
                  onManageCategories={() => openPersonalSettings("categories", false, router.push)}
                  onSetBudget={(id) => {
                    set({ budgetFocusId: id });
                    goMobile("budget");
                  }}
                />
              </div>
              <BudgetAddAction className="mt-3" onClick={() => setAddingCategory(true)}>
                {t("addCategory")}
              </BudgetAddAction>
            </>
          )}
        </TabPanel>
      </div>
    </Tabs>
  );
}
