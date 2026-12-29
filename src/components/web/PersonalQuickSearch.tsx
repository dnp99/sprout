"use client";

import { useTranslations } from "next-intl";
import { useCallback, useMemo, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { QuickSearch, type QuickSearchSource } from "@/components/shared/QuickSearch";
import { hasBankAccess, useBankStatus } from "@/hooks/useBankSync";
import { useDesktop } from "@/hooks/useDesktop";
import { useQuickSearchShortcut } from "@/hooks/useQuickSearchShortcut";
import { categoryFamilyIds } from "@/lib/quick-search";
import { filterTransactions, sortTransactions } from "@/lib/search";
import type { WebView } from "@/lib/types";
import { allTransactionsView } from "@/state/transaction-filters";
import { useStore } from "@/state/store";
import { PERSONAL_PAGES } from "./personal-pages";

/** ⌘K in Personal. The desktop shell stays mounted on phones, so the width decides. */
export function PersonalQuickSearch({ disabled }: { disabled: boolean }) {
  const desktop = useDesktop();
  const [open, setOpen] = useState(false);
  useQuickSearchShortcut(
    desktop && !disabled,
    useCallback(() => setOpen(true), []),
  );
  return open && desktop ? <PersonalSearchWindow onClose={() => setOpen(false)} /> : null;
}

function PersonalSearchWindow({ onClose }: { onClose: () => void }) {
  const nav = useTranslations("nav");
  const { transactions, categories, set } = useStore(
    useShallow((s) => ({ transactions: s.transactions, categories: s.categories, set: s.set })),
  );
  const banks = hasBankAccess(useBankStatus());
  const source = useMemo<QuickSearchSource>(
    () => ({
      pages: [
        ...PERSONAL_PAGES.filter((page) => banks || page.view !== "accounts"),
        // Bills opens from Transactions rather than the rail.
        { view: "bills" as const, icon: "transactions" as const, labelKey: "bills" },
      ].map(({ view, icon, labelKey }) => ({ id: view, icon, label: nav(labelKey) })),
      categories,
      findRecords: (query) =>
        sortTransactions(filterTransactions(transactions, { query }), "date", "desc").map(
          (row) => ({
            id: row.id,
            name: row.merchant,
            emoji: row.emoji,
            category: row.categoryName,
            date: row.occurredAt.slice(0, 10),
            amountCents: row.amountCents,
          }),
        ),
      onPage: (view) => set({ webView: view as WebView }),
      onCategory: (id) => {
        const ids = categoryFamilyIds(categories, id);
        set({
          ...allTransactionsView(),
          txnCategory: ids.length === 1 ? id : "all",
          txnCategoryIds: ids,
        });
      },
      onRecord: (id) => set({ webEditTxnId: id }),
      onAllRecords: (query) => set({ ...allTransactionsView(), txnQuery: query }),
    }),
    [banks, categories, nav, set, transactions],
  );
  return <QuickSearch source={source} onClose={onClose} />;
}
