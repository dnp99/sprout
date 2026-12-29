"use client";
import { PersonalOverviewPeriod } from "@/components/overview/PersonalOverviewPeriod";
import { useRecordPanelRoom } from "@/hooks/useRecordPanel";
import { usePageScrollReset } from "@/hooks/usePageScrollReset";

import { LoadingRegion } from "@/components/ui/LoadingIndicator";

import { useTranslations } from "next-intl";
import { formatMonthYear } from "@/lib/format";
import type { WebView } from "@/lib/types";
import { useStore } from "@/state/store";
import { useShallow } from "zustand/react/shallow";
import { MonthStepper } from "@/components/shared/MonthStepper";
import { QuickAddButton } from "@/components/shared/QuickAddButton";
import { MonthSelector } from "@/components/shared/MonthSelector";
import { HeaderActionsSlot } from "@/components/shared/HeaderActions";
import { AddModal } from "./AddModal";
import { AddCategoryModal } from "./AddCategoryModal";
import { EditBudgetModal } from "./EditBudgetModal";
import { EditTransactionModal } from "./EditTransactionModal";
import { PersonalQuickSearch } from "./PersonalQuickSearch";
import { Sidebar } from "./Sidebar";
import { Accounts } from "./views/Accounts";
import { Bills } from "./views/Bills";
import { Categories } from "./views/Categories";
import { Goals } from "./views/Goals";
import { Import } from "./views/Import";
import { Overview } from "./views/Overview";
import { Settings } from "./views/Settings";
import { Transactions } from "./views/Transactions";
import { BankReview } from "@/components/shared/bank-review/BankReview";
import { BankSignInAlert } from "@/components/shared/BankSignInAlert";
import { GroupShareNotices } from "@/components/shared/GroupShareNotices";
import { Trends } from "./views/Trends";

const VIEWS: Record<WebView, () => React.ReactNode> = {
  overview: Overview,
  transactions: Transactions,
  accounts: Accounts,
  categories: Categories,
  trends: Trends,
  goals: Goals,
  bills: Bills,
  import: Import,
  settings: Settings,
};

/** Desktop web companion: sidebar + main content, with an add-transaction modal. */
export function WebApp({ loading = false }: { loading?: boolean }) {
  const resetAdd = useStore((s) => s.resetAdd);
  const {
    webView,
    webAddOpen,
    webAddCategoryOpen,
    webEditBudgetOpen,
    webEditTxnId,
    txnQuery,
    webTxnSelectedMonth,
    webDateFrom,
    webDateTo,
    locale,
    set,
  } = useStore(
    useShallow((s) => ({
      webView: s.webView,
      webAddOpen: s.webAddOpen,
      webAddCategoryOpen: s.webAddCategoryOpen,
      webEditBudgetOpen: s.webEditBudgetOpen,
      webEditTxnId: s.webEditTxnId,
      txnQuery: s.txnQuery,
      webTxnSelectedMonth: s.webTxnSelectedMonth,
      webDateFrom: s.webDateFrom,
      webDateTo: s.webDateTo,
      locale: s.locale,
      set: s.set,
    })),
  );
  const t = useTranslations("titles");
  const tTxns = useTranslations("txns");
  const nav = useTranslations("nav");
  const recordPanel = useRecordPanelRoom();
  const View = VIEWS[webView];
  const viewportRef = usePageScrollReset(webView);

  // Trends keeps its own report controls together below the page title.
  const monthScoped = webView === "transactions" || webView === "categories" || webView === "bills";
  const periodLabel = formatMonthYear(new Date(), locale);

  const title = webView === "settings" ? nav("settings") : t(webView);

  const scrollRowsWithinView = webView === "transactions" || webView === "accounts";
  const searchingAllDates =
    webView === "transactions" &&
    txnQuery.trim().length > 0 &&
    !webTxnSelectedMonth &&
    !webDateFrom &&
    !webDateTo;

  return (
    // The desktop experience is a viewport-bound app shell. Keeping it fixed
    // prevents the document itself from scrolling when a focused control near
    // the bottom of an internally scrolling table is selected.
    <div
      data-ledger-context="personal"
      className="fixed inset-0 flex min-h-0 overflow-clip bg-bg text-ink"
    >
      <Sidebar />
      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-clip">
        {/* Header overlays the top of the scroll area (absolute) so content
            scrolls behind it — that's what makes the translucent bg-header +
            backdrop-blur read as frosted glass, matching the marketing header.
            `main` pads down by the header height (h-16) to compensate. */}
        <header className="absolute inset-x-0 top-0 z-20 flex h-16 shrink-0 items-center justify-between border-b border-edge bg-header px-[30px] backdrop-blur">
          <div className="min-w-0">
            <h1 className="flex items-center gap-2.5 text-[24px] font-bold leading-tight tracking-[-0.025em]">
              {title}
            </h1>
          </div>
          <div className="flex items-center gap-2.5">
            {webView === "overview" ? (
              <>
                <PersonalOverviewPeriod disabled={loading} />
                <QuickAddButton
                  disabled={loading}
                  onClick={() => {
                    resetAdd();
                    set({ webAddOpen: true });
                  }}
                />
              </>
            ) : monthScoped ? (
              <>
                {webView === "transactions" && <HeaderActionsSlot />}
                <MonthStepper
                  showToday={webView === "bills"}
                  defaultToCurrent={webView === "bills"}
                  ledger={webView === "transactions"}
                  disabled={loading || searchingAllDates}
                  disabledLabel={searchingAllDates ? tTxns("searchingAllDates") : undefined}
                />
              </>
            ) : webView === "import" ? (
              // Import/Export portals its toggle here; a month doesn't apply.
              <HeaderActionsSlot />
            ) : ["accounts", "trends", "settings", "goals"].includes(webView) ? null : (
              <MonthSelector label={periodLabel} />
            )}
          </div>
        </header>
        <main
          ref={viewportRef}
          data-workspace={webView}
          className={`flex min-h-0 flex-1 flex-col px-[30px] pb-[26px] pt-16 ${
            // `overflow-hidden` remains programmatically scrollable, so Chrome
            // moved the entire Transactions view to reveal a focused checkbox.
            // Clip it instead; only the transaction-row viewport should scroll.
            scrollRowsWithinView ? "overflow-clip" : "overflow-y-auto"
          }`}
        >
          {!loading && (webView === "overview" || webView === "transactions") && (
            <>
              <BankSignInAlert className="my-3" />
              <BankReview className="my-3" />
              <GroupShareNotices className="my-3" />
            </>
          )}
          {loading ? <LoadingRegion /> : <View />}
        </main>
      </div>
      {webAddOpen && <AddModal />}
      {webAddCategoryOpen && <AddCategoryModal />}
      {webEditBudgetOpen && <EditBudgetModal />}
      {webEditTxnId && !(webView === "transactions" && recordPanel) && <EditTransactionModal />}
      <PersonalQuickSearch disabled={loading} />
    </div>
  );
}
