"use client";

import { useLayoutEffect, useRef } from "react";
import { useDesktop } from "@/hooks/useDesktop";
import { personalLedgerViewIdentity } from "@/lib/pwa/ledger-view";
import { useMobilePageScroll } from "@/hooks/useMobilePageScroll";
import { useMobileBackLayer } from "@/hooks/useMobileBackLayer";
import { sectionForMobileScreen } from "@/lib/nav";
import { LoadingRegion } from "@/components/ui/LoadingIndicator";

import { MobileAccountHeader } from "./MobileAccountHeader";
import { PersonalMobileBudgetControls } from "./PersonalMobileBudgetControls";

import { ScrollRecordAction } from "@/components/shared/ScrollRecordAction";
import { useShallow } from "zustand/react/shallow";
import type { MobileScreen } from "@/lib/types";
import { useStore } from "@/state/store";
import { TabBar } from "./TabBar";
import { Add } from "./screens/Add";
import { AddBill } from "./screens/AddBill";
import { AddCategory } from "./screens/AddCategory";
import { Accounts } from "@/components/accounts/Accounts";
import { AccountDetail } from "@/components/accounts/AccountDetail";
import { Activity } from "./screens/Activity";
import { Bills } from "./screens/Bills";
import { BudgetSetup } from "./screens/BudgetSetup";
import { Categories } from "./screens/Categories";
import { CategoryDetail } from "./screens/CategoryDetail";
import { ConnectedAppsScreen } from "./screens/ConnectedAppsScreen";
import { RulesScreen } from "./screens/RulesScreen";
import { SecurityScreen } from "./screens/SecurityScreen";
import { Goals } from "./screens/Goals";
import { Home } from "./screens/Home";
import { Import } from "./screens/Import";
import { ManageRecurring } from "./screens/ManageRecurring";
import { Search } from "./screens/Search";
import { Settings } from "./screens/Settings";
import { Trends } from "./screens/Trends";
import { TransactionDetail } from "./screens/TransactionDetail";
import { MobileHeader, hasMobileHeader } from "./MobileHeader";

const SCREENS: Record<MobileScreen, () => React.ReactNode> = {
  home: Home,
  categories: Categories,
  catDetail: CategoryDetail,
  addCat: AddCategory,
  // The editor opens over the Budget tab; see isBudgetEditor below.
  budget: Categories,
  settings: Settings,
  search: Search,
  trends: Trends,
  goals: Goals,
  bills: Bills,
  addBill: AddBill,
  recurring: ManageRecurring,
  history: Activity,
  accounts: Accounts,
  accountDetail: AccountDetail,
  txnDetail: TransactionDetail,
  import: Import,
  connectedApps: ConnectedAppsScreen,
  security: SecurityScreen,
  rules: RulesScreen,
  add: Add,
};

/** Mobile phone experience: the active screen over a sticky tab bar. */
export function MobileApp({ loading = false }: { loading?: boolean }) {
  const { mobileScreen, addReturnTo, txnReturnTo, selectedCategoryId, goMobile } = useStore(
    useShallow((s) => ({
      mobileScreen: s.mobileScreen,
      addReturnTo: s.addReturnTo,
      txnReturnTo: s.txnReturnTo,
      selectedCategoryId: s.selectedCategoryId,
      goMobile: s.goMobile,
    })),
  );
  const resetAdd = useStore((s) => s.resetAdd);
  const isAddScreen = mobileScreen === "add";
  const isEditScreen = mobileScreen === "txnDetail";
  const isBudgetEditor = mobileScreen === "budget";
  const backgroundScreen = isBudgetEditor
    ? "categories"
    : isEditScreen
      ? txnReturnTo
      : isAddScreen
        ? addReturnTo === "add"
          ? "home"
          : addReturnTo
        : mobileScreen;
  const desktop = useDesktop();
  const detail = !sectionForMobileScreen(backgroundScreen);
  const previous = useRef(backgroundScreen);
  const parent = useRef<MobileScreen>("home");
  useLayoutEffect(() => {
    if (previous.current !== backgroundScreen && detail) parent.current = previous.current;
    previous.current = backgroundScreen;
  }, [backgroundScreen, detail]);
  useMobileBackLayer(detail, () => goMobile(parent.current));
  const ledgerView = useStore(personalLedgerViewIdentity);
  const viewportRef = useMobilePageScroll(
    `${backgroundScreen}:${backgroundScreen === "catDetail" ? selectedCategoryId : backgroundScreen === "history" ? ledgerView : ""}`,
    detail || backgroundScreen === "import" || backgroundScreen === "bills",
    !desktop,
    !loading,
  );
  const Screen = SCREENS[backgroundScreen];
  const showHeader = hasMobileHeader(backgroundScreen);

  return (
    <div
      data-ledger-context="personal"
      className="mobile-app-frame relative flex w-full max-w-app flex-col bg-bg"
    >
      <div ref={viewportRef} data-mobile-scroll className="mobile-page-scroll">
        <div className="mobile-ledger-header">
          <MobileAccountHeader screen={backgroundScreen} />
        </div>
        <MobileHeader screen={backgroundScreen} />
        {!isAddScreen && (backgroundScreen === "home" || backgroundScreen === "history") && (
          <ScrollRecordAction
            key={`record:${backgroundScreen}`}
            disabled={loading}
            onClick={() => {
              resetAdd();
              goMobile("add");
            }}
          />
        )}
        <main
          key={backgroundScreen}
          data-mobile-page={backgroundScreen}
          className={`mobile-screen-enter pb-4 ${showHeader ? "" : "pt-4"}`}
        >
          {(backgroundScreen === "categories" || backgroundScreen === "goals") && (
            <PersonalMobileBudgetControls
              active={backgroundScreen === "categories" ? "budget" : "goals"}
            />
          )}
          {loading ? <LoadingRegion /> : <Screen />}
        </main>
      </div>
      <TabBar screen={backgroundScreen} />
      {isAddScreen && !loading && <Add />}
      {isEditScreen && !loading && <TransactionDetail />}
      {isBudgetEditor && !loading && <BudgetSetup />}
    </div>
  );
}
