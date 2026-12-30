"use client";
import { useMobilePageScroll } from "@/hooks/useMobilePageScroll";
import { abandonMobileHistoryLayers } from "@/lib/pwa/mobile-history";
import { usePageScrollReset } from "@/hooks/usePageScrollReset";
import { MobileTransactionControls } from "@/components/shared/MobileTransactionControls";
import { PageAlert } from "@/components/ui/PageAlert";
import { LoadingRegion } from "@/components/ui/LoadingIndicator";
import { GroupMobileNavigation } from "./GroupMobileNavigation";
import { QuickAddButton } from "@/components/shared/QuickAddButton";
import { ScrollRecordAction } from "@/components/shared/ScrollRecordAction";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { DesktopAccountMenu } from "@/components/settings/DesktopAccountMenu";
import type { SettingsLink } from "@/components/settings/MobileAccountMenu";
import { goToSettings } from "@/components/settings/open-settings";
import { showSettingsSection } from "@/components/settings/SettingsWorkspace";
import { GroupAccountHeader } from "./GroupAccountHeader";
import { MobileBudgetControls } from "@/components/shared/MobileBudgetControls";
import { GroupSectionTitle } from "./GroupHeaderTitle";
import { UNCATEGORIZED_ROW } from "@/lib/groups/budget-view";
import { GroupQuickSearch } from "./GroupQuickSearch";
import { GroupPeriodPlanning } from "./GroupPeriodPlanning";

import { useSidebarCollapsed } from "@/components/shared/useSidebarCollapsed";
import { Archive, ChevronLeft, ChevronRight, CircleAlert, Sprout } from "lucide-react";
import { navIcon } from "@/components/shared/nav-icons";
import { Navigation, NavigationItem } from "@/components/ui/Navigation";
import { ledgerFilterParams, type GroupLedgerFilters } from "@/lib/groups/search";

import { withoutEntries } from "@/lib/groups/hidden-entries";
import { groupToday } from "@/lib/groups/navigation";
import { GroupHeaderReportControls } from "./GroupHeaderReportControls";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useDesktop } from "@/hooks/useDesktop";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useStore } from "@/state/store";
import { ContextSwitch } from "./ContextSwitch";
import { GroupDirectory } from "./GroupDirectory";
import { GroupTransactions } from "./GroupLedger";
import { GroupOverview } from "./GroupOverview";
import { useSettlementLeaveGuard } from "./useSettlementLeaveGuard";
import { GroupSettlements } from "./GroupSettlements";
import { GroupTransactionsBack } from "./GroupTransactionsBack";
import { HeaderActionsSlot } from "@/components/shared/HeaderActions";
import { GroupImport } from "./GroupImport";
import { GroupSettings } from "./GroupSettings";
import { GroupTrends } from "./GroupTrends";
import type { TrendPeriod } from "@/lib/reports";
import { NewTransactionDialog } from "@/components/shared/NewTransactionDialog";
import { GroupEntryDialog } from "./GroupEntryDialog";
import { useGroupMutation } from "./ui";
import type { GroupEntry } from "@/lib/groups/dto";

function routeId(pathname: string): string | undefined {
  return pathname.split("/")[2] || undefined;
}

const emptyLedgerFilters: GroupLedgerFilters = { scope: "month" };

const tabs = [
  "overview",
  "transactions",
  "budget",
  "trends",
  "goals",
  "import",
  "settings",
] as const;
/** One responsive household shell avoids parallel desktop/mobile data requests. */
export function GroupApp() {
  const pathname = usePathname(),
    router = useRouter(),
    id = routeId(pathname),
    tab = pathname.split("/")[3] || "overview";
  const { collapsed, toggle } = useSidebarCollapsed();
  const nav = useTranslations("nav");
  const t = useTranslations("groups"),
    data = useStore((s) => s.groupData),
    error = useStore((s) => s.groupError),
    loading = useStore((s) => s.groupLoading);
  const tabLabel = (section: string) => (section === "settlements" ? t(section) : nav(section));
  const activeTab = ["bills", "settlements"].includes(tab) ? "transactions" : tab;
  const load = useStore((s) => s.loadGroup),
    loadList = useStore((s) => s.loadGroupList);
  const listedGroupName = useStore((s) => s.groupList.find((group) => group.id === id)?.name);
  const rememberedMonth = useStore((s) => (id ? s.groupMonths[id] : undefined));
  const [ledgerSearch, setLedgerSearch] = useState<{
    groupId: string | undefined;
    filters: GroupLedgerFilters;
  }>({ groupId: id, filters: emptyLedgerFilters });
  // Payer identities belong to a group; never carry one into a different group.
  const desktop = useDesktop();
  const mobileHeaderHidden = [
    "overview",
    "trends",
    "budget",
    "goals",
    "settings",
    "settlements",
  ].includes(tab);
  const viewportRef = usePageScrollReset(`${id ?? "directory"}:${tab}`, desktop);
  const ledgerFilters = ledgerSearch.groupId === id ? ledgerSearch.filters : emptyLedgerFilters;
  const [ledgerDate, setLedgerDate] = useState<string | undefined>();
  const [trendPeriod, setTrendPeriod] = useState<TrendPeriod>("month");
  // Trends reads the full report history, so its month need not change the
  // ledger snapshot, pagination, or the remembered Transactions month.
  const [trendMonth, setTrendMonth] = useState(() => groupToday().slice(0, 7));
  const [month, setMonth] = useState(() => rememberedMonth ?? groupToday().slice(0, 7)),
    [page, setPage] = useState(0),
    [editing, setEditing] = useState<GroupEntry | null | undefined>(undefined),
    [refund, setRefund] = useState<GroupEntry | null>(null),
    // The record Transactions is showing, beside its list or in a dialog.
    [recordId, setRecordId] = useState<string | null>(null);
  const mobileViewportRef = useMobilePageScroll(
    `${id ?? "directory"}:${tab}:${tab === "transactions" ? `${month}:${page}:${ledgerFilterParams(ledgerFilters)}` : ""}`,
    ["settlements", "import", "bills"].includes(tab),
    !desktop,
    (!loading && data?.group.id === id) || !id,
  );
  const refresh = useCallback(
    async (background = false) => {
      await Promise.all([
        id
          ? load(id, month, page, tab === "transactions" ? ledgerFilters : {}, background)
          : Promise.resolve(),
        loadList(),
      ]);
    },
    [id, load, loadList, month, page, tab, ledgerFilters],
  );
  const [importBusy, setImportBusy] = useState(false);
  const settlementGuard = useSettlementLeaveGuard(importBusy);
  const { run, busy: mutationBusy, deleting } = useGroupMutation(refresh);
  const busy = mutationBusy || importBusy;
  useEffect(() => {
    // Section changes need ledger data, not another membership-list request.
    // Mutations and resume refreshes still revalidate both in parallel.
    if (id) void load(id, month, page, tab === "transactions" ? ledgerFilters : {}).catch(() => {});
  }, [id, load, month, page, tab, ledgerFilters]);
  useEffect(() => {
    void loadList().catch(() => {});
  }, [loadList]);
  useEffect(() => {
    const focus = () => {
      // Editable screens retain their loaded revision until save/review; polling
      // must not silently advance a draft's concurrency baseline.
      if (
        !document.hidden &&
        editing === undefined &&
        !busy &&
        !document.querySelector(
          '[role="dialog"],[data-record-editing],input:focus,textarea:focus,select:focus',
        ) &&
        !["settlements", "settings", "import"].includes(tab)
      )
        void refresh(true).catch(() => {});
    };
    window.addEventListener("sprout:resume", focus);
    const timer = setInterval(focus, 25000);
    return () => {
      window.removeEventListener("sprout:resume", focus);
      clearInterval(timer);
    };
  }, [refresh, editing, busy, tab]);
  const hiddenIds = useStore((s) => s.groupHiddenIds);
  const snapshot = useMemo(
    () => (data && data.group.id === id ? withoutEntries(data, hiddenIds) : null),
    [data, id, hiddenIds],
  );
  const groupName = id ? snapshot?.group.name || listedGroupName : undefined;
  // Never show or edit a new month with the previous month's snapshot.
  const budgetLoading = tab === "budget" && (rememberedMonth !== month || (loading && !busy));
  const prepareNavigation = async () => {
    if (busy || !(await settlementGuard.beforeLeave())) return false;
    settlementGuard.setDirty(false);
    if (!desktop) abandonMobileHistoryLayers();
    setEditing(undefined);
    setRefund(null);
    setRecordId(null);
    setPage(0);
    return true;
  };
  const navigate = async (target: string) => {
    if (await prepareNavigation()) router.push(target, { scroll: false });
  };
  /** The group's Settings page. The directory has none, so it opens Personal's. */
  const openSettings = async (section: string | null) => {
    if (id && tab === "settings") showSettingsSection(section);
    else if (await prepareNavigation()) goToSettings(section, router.push, id && `/groups/${id}`);
  };
  const settingsLink: SettingsLink = {
    context: id ? "group" : "personal",
    disabled: busy,
    onOpen: (section) => void openSettings(section ?? null),
  };
  /** Transactions narrowed to these filters, in place of whatever it showed before. */
  const openLedger = (filters: GroupLedgerFilters) => {
    setLedgerDate(undefined);
    setLedgerSearch({ groupId: id, filters });
    void navigate(`/groups/${id}/transactions`);
  };
  const openRecord = async (entry: GroupEntry) => {
    // Saving a record refreshes the group, which must not run under these pages' drafts.
    if (["settlements", "settings", "import"].includes(tab)) {
      if (!(await prepareNavigation())) return;
      router.push(`/groups/${id}/transactions`, { scroll: false });
      return setRecordId(entry.id);
    }
    if (tab === "transactions") return setRecordId(entry.id);
    setRefund(null);
    setEditing(entry);
  };
  const openDirectory: React.MouseEventHandler<HTMLAnchorElement> = (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    void navigate("/groups");
  };
  const resetAdd = useStore((s) => s.resetAdd);
  const openAdd = () => {
    resetAdd();
    setRefund(null);
    setEditing(null);
  };
  const closeEntry = () => {
    if (busy) return;
    setEditing(undefined);
    setRefund(null);
  };
  const changeMonth = (value: string) => {
    if (busy) return;
    setEditing(undefined);
    setRefund(null);
    setRecordId(null);
    setLedgerDate(undefined);
    setMonth(value);
    if (tab === "transactions") {
      setLedgerSearch({
        groupId: id,
        // Header navigation returns to month browsing. Custom ranges are only
        // applied through Filters and would otherwise override this month.
        filters: { ...ledgerFilters, scope: "month", dateFrom: undefined, dateTo: undefined },
      });
    }
    setPage(0);
  };
  const addDisabled = !snapshot || busy || deleting || loading || !!snapshot.group.archivedAt;
  const mobileTransactions = tab === "transactions" && !desktop;
  const headerReportControls = (
    <GroupHeaderReportControls
      tab={tab}
      month={month}
      date={ledgerDate}
      busy={busy}
      onMonthChange={changeMonth}
      onDateChange={setLedgerDate}
    />
  );
  return (
    <div
      data-ledger-context="group"
      className="mobile-app-frame mx-auto max-w-app bg-bg text-ink lg:fixed lg:inset-0 lg:mx-0 lg:flex lg:max-w-none lg:overflow-hidden"
    >
      <div ref={mobileViewportRef} data-mobile-scroll className="mobile-page-scroll lg:contents">
        <aside
          className={`group-sidebar mobile-ledger-header relative border-b border-edge bg-bg p-3 pt-[calc(env(safe-area-inset-top)+0.75rem)] lg:flex lg:shrink-0 lg:flex-col lg:bg-sidebar lg:border-b-0 lg:border-r lg:py-5 ${collapsed ? "lg:w-[68px] lg:px-2" : "lg:w-[232px] lg:px-[14px]"}`}
        >
          <button
            type="button"
            onClick={toggle}
            aria-label={nav(collapsed ? "expandSidebar" : "collapseSidebar")}
            className="absolute -right-[15px] top-1/2 z-40 hidden h-[30px] w-[30px] -translate-y-1/2 items-center justify-center rounded-full border border-edge bg-card text-muted shadow-sm hover:bg-track lg:flex"
          >
            {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>
          <div
            className={`mb-4 hidden items-center lg:flex ${collapsed ? "flex-col gap-1" : "justify-between pl-2"}`}
          >
            <Link
              href="/groups"
              onClick={openDirectory}
              className="flex items-center gap-2 text-lg font-bold tracking-[-0.01em] text-primary"
            >
              <Sprout size={22} strokeWidth={2} /> {!collapsed && "Sprout"}
            </Link>
            <NotificationBell
              layout="rail"
              settings={settingsLink}
              onNavigate={(href) => void navigate(href)}
            />
          </div>
          <div className="lg:hidden">
            <GroupAccountHeader
              id={id}
              section={tab}
              name={groupName}
              members={snapshot?.members}
              disabled={busy}
              settings={settingsLink}
              onNavigate={(href) => void navigate(href)}
              beforeNavigate={prepareNavigation}
            />
          </div>
          <div className="hidden lg:block">
            <ContextSwitch
              group
              groupName={groupName}
              desktop
              collapsed={collapsed}
              disabled={busy}
              beforeNavigate={prepareNavigation}
            />
          </div>
          {id && (
            <Navigation
              layout="rail"
              aria-label={t("groupNavigation")}
              className="mt-[22px] hidden lg:block"
            >
              {tabs.map((item) => {
                const Icon = navIcon(item, activeTab === item);
                return (
                  <NavigationItem
                    key={item}
                    disabled={busy}
                    active={activeTab === item}
                    collapsed={collapsed}
                    label={tabLabel(item)}
                    icon={<Icon size={17} strokeWidth={2} />}
                    onClick={() =>
                      navigate(`/groups/${id}${item === "overview" ? "" : `/${item}`}`)
                    }
                  />
                );
              })}
            </Navigation>
          )}
          <div className="mt-auto hidden border-t border-edge pt-3 lg:block">
            <DesktopAccountMenu compact={collapsed} settings={settingsLink} />
          </div>
        </aside>
        <div
          ref={viewportRef}
          className="group-page-content min-w-0 flex-1 overflow-y-auto pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pb-0"
        >
          {id && mobileTransactions && (
            <MobileTransactionControls
              monthControl={headerReportControls}
              groupId={id}
              disabled={busy}
            />
          )}
          {id && !mobileTransactions && (
            <header
              className={`${mobileHeaderHidden ? "" : "mobile-transaction-header"} group-ledger-desktop-header sticky top-0 z-20 ${mobileHeaderHidden ? "hidden lg:flex" : "flex"} flex-wrap items-center justify-between gap-3 border-b border-edge bg-header px-4 py-3.5 backdrop-blur lg:min-h-16 lg:flex-nowrap lg:px-[30px] lg:py-1`}
            >
              <div
                className={`min-w-0 flex-1 hidden lg:block ${["overview", "trends", "budget", "goals"].includes(tab) ? "basis-full lg:basis-auto" : ""}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <GroupSectionTitle section={tab} name={groupName} members={snapshot?.members} />
                </div>
              </div>
              {tab === "transactions" && <HeaderActionsSlot />}
              {headerReportControls}
              {desktop && tab === "overview" && (
                <QuickAddButton disabled={addDisabled} onClick={openAdd} />
              )}
              {(tab === "import" || tab === "trends") && <HeaderActionsSlot />}
            </header>
          )}
          {id && !desktop && (tab === "overview" || tab === "transactions") && (
            <ScrollRecordAction key={`${id}:${tab}`} disabled={addDisabled} onClick={openAdd} />
          )}
          <main
            key={tab}
            data-workspace={tab}
            className="mobile-screen-enter group-workspace space-y-4 p-4 lg:px-[30px] lg:pb-[26px] lg:pt-4"
          >
            {id && tab === "settlements" && (
              <GroupTransactionsBack
                busy={busy}
                onBack={() => void navigate(`/groups/${id}/transactions`)}
              />
            )}
            {id && !desktop && (tab === "budget" || tab === "goals") && (
              <MobileBudgetControls
                active={tab}
                month={month}
                onMonthChange={changeMonth}
                disabled={busy}
                onSectionChange={(value) => navigate(`/groups/${id}/${value}`)}
              />
            )}
            {!id ? (
              <GroupDirectory />
            ) : error ? (
              <PageAlert
                icon={CircleAlert}
                title={error}
                tone="error"
                action={t("reload")}
                onClick={() => void refresh()}
              />
            ) : !snapshot || budgetLoading ? (
              <LoadingRegion />
            ) : (
              <>
                {snapshot.group.archivedAt && (
                  <PageAlert
                    icon={Archive}
                    title={t("archivedTitle")}
                    detail={t("archivedDetail")}
                  />
                )}
                {tab === "overview" && (
                  <GroupOverview
                    key={id}
                    data={snapshot}
                    month={month}
                    onMonthChange={changeMonth}
                    loading={loading}
                    busy={busy}
                    addDisabled={addDisabled}
                    onAdd={openAdd}
                    onEdit={(entry) => {
                      setRefund(null);
                      setEditing(entry);
                    }}
                    onViewAll={() => navigate(`/groups/${id}/transactions`)}
                    onExplore={() => navigate(`/groups/${id}/trends`)}
                    onBudget={() => navigate(`/groups/${id}/budget`)}
                    onSettle={() => navigate(`/groups/${id}/settlements`)}
                  />
                )}
                {tab === "transactions" && (
                  <GroupTransactions
                    key={id}
                    data={snapshot}
                    month={month}
                    refresh={refresh}
                    run={run}
                    writesPaused={deleting}
                    busy={busy}
                    openId={recordId}
                    onOpen={setRecordId}
                    onBusyChange={setImportBusy}
                    selectedDate={ledgerDate}
                    onClearDate={() => setLedgerDate(undefined)}
                    page={page}
                    setPage={setPage}
                    filters={ledgerFilters}
                    loading={loading}
                    onFiltersChange={(filters) => {
                      if (filters.scope === "all" || filters.dateFrom || filters.dateTo)
                        setLedgerDate(undefined);
                      setLedgerSearch({ groupId: id, filters });
                      setPage(0);
                    }}
                    onAdd={openAdd}
                    onEdit={(e) => {
                      setRefund(null);
                      setEditing(e);
                    }}
                    onRefund={(e) => {
                      setRefund(e);
                      setEditing(null);
                    }}
                  />
                )}
                {tab === "trends" && (
                  <GroupTrends
                    // Filters and the chosen list belong to one group's report.
                    key={snapshot.group.id}
                    data={snapshot}
                    scope={{ period: trendPeriod, month: trendMonth }}
                    onScopeChange={({ period, month: nextMonth }) => {
                      setTrendPeriod(period);
                      setTrendMonth(nextMonth);
                    }}
                  />
                )}
                {(tab === "goals" || tab === "bills" || tab === "budget") && (
                  <GroupPeriodPlanning
                    key={`${id}:${tab}:${month}`}
                    data={snapshot}
                    month={month}
                    tab={tab}
                    run={run}
                    busy={busy}
                    onManageCategories={() => void openSettings("categories")}
                    onOpenCategory={(categoryId) =>
                      openLedger({
                        scope: "month",
                        ...(categoryId === UNCATEGORIZED_ROW
                          ? { quick: "uncategorized" }
                          : { categoryIds: [categoryId] }),
                      })
                    }
                  />
                )}
                {tab === "settlements" && (
                  <GroupSettlements
                    onDirtyChange={settlementGuard.setDirty}
                    key={id}
                    data={snapshot}
                    month={month}
                    run={run}
                    busy={busy}
                  />
                )}
                {tab === "import" && (
                  <GroupImport
                    key={id}
                    data={snapshot}
                    refresh={refresh}
                    onBusyChange={setImportBusy}
                    onViewTransactions={() => navigate(`/groups/${id}/transactions`)}
                  />
                )}
                {tab === "settings" && (
                  <GroupSettings
                    key={id}
                    data={snapshot}
                    run={run}
                    busy={busy}
                    onLeave={() => navigate("/groups")}
                    onPersonalChange={() => void refresh(true)}
                  />
                )}
              </>
            )}
          </main>
        </div>
      </div>
      {settlementGuard.confirmation}
      {id && <GroupMobileNavigation id={id} tab={tab} busy={busy} onNavigate={navigate} />}
      <GroupQuickSearch
        data={snapshot}
        disabled={!desktop || busy || deleting}
        pages={[...tabs, "bills" as const, "settlements" as const].map((item) => ({
          id: item,
          icon: item === "bills" || item === "settlements" ? "transactions" : item,
          label: tabLabel(item),
        }))}
        onPage={(item) => navigate(`/groups/${id}${item === "overview" ? "" : `/${item}`}`)}
        onRecord={(entry) => void openRecord(entry)}
        onFilter={openLedger}
      />
      {editing === null && !refund && snapshot && (
        <NewTransactionDialog
          originGroup={snapshot}
          originBusy={busy}
          onGroupClose={closeEntry}
          refreshGroup={refresh}
        />
      )}
      {editing !== undefined && (editing || refund) && snapshot && (
        <GroupEntryDialog
          data={snapshot}
          editing={editing}
          refund={refund}
          run={run}
          busy={busy}
          onClose={closeEntry}
          onRefund={(entry) => {
            setRefund(entry);
            setEditing(null);
          }}
          onDone={() => {
            setEditing(undefined);
            setRefund(null);
          }}
        />
      )}
    </div>
  );
}
