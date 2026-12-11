"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import { createPortal } from "react-dom";
import { usePathname, useSearchParams, useRouter } from "next/navigation";
import { Check, ChevronDown, Plus, UserRound, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { useStore } from "@/state/store";
import { Popover } from "@/components/ui/Popover";
import {
  contextSection,
  personalContextPath,
  groupContextPath,
} from "@/lib/groups/context-navigation";

type LedgerLink = {
  key: string;
  label: string;
  href: string;
  active: boolean;
  icon: typeof UserRound;
};

/** Route-derived selection keeps financial context independent of menu state. */
export function ContextSwitch({
  group = false,
  groupName,
  desktop = false,
  inlineHeader = false,
  collapsed = false,
  disabled = false,
  beforeNavigate,
  selection,
}: {
  group?: boolean;
  groupName?: string;
  desktop?: boolean;
  inlineHeader?: boolean;
  collapsed?: boolean;
  disabled?: boolean;
  beforeNavigate?: () => boolean | Promise<boolean>;
  selection?: {
    id: string | null;
    name?: string;
    onSelect: (id: string | null, name?: string) => void;
  };
}) {
  const t = useTranslations("groups");
  const pathname = usePathname();
  const router = useRouter();
  const search = useSearchParams();
  const list = useStore((s) => s.groupList);
  const load = useStore((s) => s.loadGroupList);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const personalButton = useRef<HTMLButtonElement>(null);
  const groupsButton = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  const toggleId = useId();
  const [expandedHeight, setExpandedHeight] = useState<number | null>(null);
  const expanded = expandedHeight !== null;
  const menuId = useId();
  const [position, setPosition] = useState<{
    left: number;
    top: number;
    width: number;
    maxHeight: number;
  } | null>(null);
  const [listStatus, setListStatus] = useState<"loading" | "ready" | "error">("loading");
  const [pending, startTransition] = useTransition();
  const [checking, setChecking] = useState(false);
  const inFlight = useRef(false);
  const blocked = disabled || pending || checking;
  const open = position !== null;
  const section = contextSection(pathname, search.get("section"));
  const isGroup = selection ? selection.id !== null : group;
  const id = selection ? selection.id : group ? pathname.split("/")[2] : undefined;
  const membership = list.find((item) => item.id === id);
  const name = selection?.name || groupName || membership?.name;
  const currentName = name || t("title");
  const label = isGroup ? currentName : t("personal");
  const namedGroup = Boolean(isGroup && id && name);
  const Icon = isGroup ? Users : UserRound;
  const knownGroups = id && !membership ? [{ id, name: currentName }, ...list] : list;
  const personal: LedgerLink = {
    key: "personal",
    label: t("personal"),
    href: personalContextPath(section),
    active: !isGroup,
    icon: UserRound,
  };
  const groupEntries: LedgerLink[] = (expanded ? list : knownGroups)
    .filter((item) => !selection || !("archivedAt" in item) || !item.archivedAt)
    .map((item) => ({
      key: item.id,
      label: item.name,
      href: groupContextPath(item.id, section),
      active: item.id === id,
      icon: Users,
    }));
  const manage: LedgerLink = {
    key: "manage",
    label: t("manageGroups"),
    href: `/groups?manage=1${section === "overview" ? "" : `&section=${encodeURIComponent(section)}`}`,
    active: pathname === "/groups" && search.get("manage") === "1",
    icon: Plus,
  };
  const entries: LedgerLink[] = [
    ...(!expanded ? [personal] : []),
    ...groupEntries,
    ...(!selection ? [manage] : []),
  ];
  const loadingGroups = listStatus === "loading";
  const hasGroupPicker = listStatus === "ready" && groupEntries.length > 1;

  const dismiss = useCallback(() => {
    setPosition(null);
    setExpandedHeight(null);
  }, []);

  function closeAndFocus() {
    if (expanded) restoreFocus.current = true;
    else trigger.current?.focus();
    dismiss();
  }

  function closeMenuAndFocus() {
    if (!expanded) {
      closeAndFocus();
      return;
    }
    setPosition(null);
    groupsButton.current?.focus();
  }

  useEffect(() => {
    if (expanded) (isGroup ? groupsButton : personalButton).current?.focus();
    else if (restoreFocus.current) {
      restoreFocus.current = false;
      trigger.current?.focus();
    }
  }, [expanded, isGroup]);

  useEffect(() => {
    if (!pending && !checking) inFlight.current = false;
  }, [pending, checking]);

  useEffect(() => {
    if (!open) return;
    const current = menu.current?.querySelector<HTMLElement>("[aria-current]");
    (current ?? menu.current?.querySelector<HTMLElement>('[role="menuitem"]'))?.focus();
    // Keep the popup anchored to a visible header as the workspace scrolls.
    const scroll = (event: Event) => {
      if (!menu.current?.contains(event.target as Node)) dismiss();
    };
    window.addEventListener("resize", dismiss);
    document.addEventListener("scroll", scroll, true);
    return () => {
      window.removeEventListener("resize", dismiss);
      document.removeEventListener("scroll", scroll, true);
    };
  }, [open, dismiss]);

  function show(anchor: HTMLButtonElement) {
    if (blocked) return;
    const rect = anchor.getBoundingClientRect();
    const width = Math.min(268, window.innerWidth - 24);
    setPosition({
      left: Math.max(12, Math.min(rect.left, window.innerWidth - width - 12)),
      top: rect.bottom + 6,
      width,
      maxHeight: Math.max(44, window.innerHeight - rect.bottom - 18),
    });
    if (!expanded) refreshGroups();
  }

  function refreshGroups() {
    // The store keeps the membership list cached between opens. Show it right
    // away and refresh silently; only surface the loading row on a cold open
    // with nothing cached, so reopening never flashes "Loading…" and shrinks.
    const cached = list.length > 0;
    setListStatus(cached ? "ready" : "loading");
    void load().then(
      () => setListStatus("ready"),
      () => setListStatus(cached ? "ready" : "error"),
    );
  }

  function activateGroups(anchor: HTMLButtonElement) {
    if (blocked || loadingGroups) return;
    if (open) closeMenuAndFocus();
    else if (hasGroupPicker) show(anchor);
    else if (listStatus === "error") {
      // The directory can retry membership loading without routing to a stale group.
      void selectRoute({ ...manage, href: groupContextPath(undefined, section), active: false });
    } else void selectRoute(groupEntries[0] ?? manage);
  }

  async function navigate(event: MouseEvent<HTMLAnchorElement>, entry: LedgerLink) {
    if (blocked || inFlight.current) {
      event.preventDefault();
      return;
    }
    // Keep browser-native modified links available for opening another ledger.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0)
      return;
    event.preventDefault();
    await selectRoute(entry);
  }

  async function selectRoute(entry: LedgerLink) {
    if (blocked || inFlight.current) return;
    closeAndFocus();
    if (entry.active) return;
    // Lock before an async discard guard yields to another selection.
    inFlight.current = true;
    let accepted = false;
    try {
      if (beforeNavigate) {
        setChecking(true);
        if (!(await beforeNavigate())) return;
      }
      startTransition(() => router.push(entry.href, { scroll: false }));
      accepted = true;
    } finally {
      setChecking(false);
      if (!accepted) inFlight.current = false;
    }
  }

  function activateTrigger(anchor: HTMLButtonElement) {
    if (blocked) return;
    if (inlineHeader) {
      // Preserve the original header height even when a translated title wraps.
      const row = anchor.closest(".transaction-page-identity") ?? anchor;
      setExpandedHeight(row.getBoundingClientRect().height);
      // Resolve membership before offering a picker or choosing a sole destination.
      refreshGroups();
    } else if (open) dismiss();
    else show(anchor);
  }

  function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape" || event.key === "Tab") {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
      }
      closeMenuAndFocus();
      return;
    }
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    const items = Array.from(
      menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [],
    );
    const index = items.indexOf(document.activeElement as HTMLElement);
    const next =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? items.length - 1
          : (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
    event.preventDefault();
    items[next]?.focus();
  }

  return (
    <Popover
      open={open || expanded}
      onClose={dismiss}
      portalBoundary={menu}
      className={
        desktop
          ? "relative w-full"
          : `ledger-switch-mobile relative min-w-0 max-w-full ${expanded ? "ledger-switch-inline" : ""}`
      }
    >
      {expanded ? (
        <div
          id={toggleId}
          role="group"
          aria-label={t("context")}
          className="ledger-switch-toggle"
          style={{ minHeight: expandedHeight }}
          onKeyDown={(event) => {
            if (event.key !== "Escape" || open) return;
            event.preventDefault();
            event.stopPropagation();
            closeAndFocus();
          }}
        >
          <button
            ref={personalButton}
            type="button"
            aria-pressed={!isGroup}
            disabled={blocked}
            className="ledger-switch-segment text-label"
            onClick={() => void selectRoute(personal)}
          >
            <UserRound fill="currentColor" size={16} strokeWidth={2} aria-hidden="true" />
            {personal.label}
          </button>
          <button
            ref={groupsButton}
            type="button"
            aria-current={isGroup ? "true" : undefined}
            aria-haspopup={hasGroupPicker ? "menu" : undefined}
            aria-expanded={hasGroupPicker ? open : undefined}
            aria-controls={open ? menuId : undefined}
            aria-busy={loadingGroups}
            aria-disabled={loadingGroups || undefined}
            disabled={blocked}
            className="ledger-switch-segment text-label"
            onClick={(event) => activateGroups(event.currentTarget)}
          >
            <Users size={16} strokeWidth={2} aria-hidden="true" />
            {t("title")}
            {hasGroupPicker && <ChevronDown size={14} strokeWidth={2} aria-hidden="true" />}
          </button>
        </div>
      ) : (
        <button
          ref={trigger}
          type="button"
          aria-label={t("switchLedger", {
            name: namedGroup ? t("groupContext", { name: label }) : label,
          })}
          title={label}
          data-ledger-kind={isGroup ? "group" : "personal"}
          aria-haspopup={inlineHeader ? undefined : "menu"}
          aria-expanded={open || expanded}
          aria-controls={inlineHeader ? toggleId : open ? menuId : undefined}
          aria-busy={pending || checking}
          disabled={disabled}
          aria-disabled={blocked || undefined}
          onClick={(event) => activateTrigger(event.currentTarget)}
          onKeyDown={(event) => {
            if (!open && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
              event.preventDefault();
              activateTrigger(event.currentTarget);
            }
          }}
          className={`ledger-switch-trigger text-label ${desktop ? "ledger-switch-rail w-full rounded-[10px]" : "ledger-switch-badge max-w-full rounded-full"} ${collapsed ? "justify-center" : ""}`}
        >
          <Icon
            size={16}
            strokeWidth={2}
            fill={isGroup ? "none" : "currentColor"}
            aria-hidden="true"
            className="shrink-0"
          />
          {!collapsed && (
            <>
              {desktop ? (
                // The rail has room to name the space; a generic "Switch" made
                // the current Personal/Group context unreadable at a glance.
                <span className="ledger-switch-label min-w-0 flex-1 text-left">
                  <span className="ledger-switch-kind block truncate">
                    {t(isGroup ? "groupSpace" : "personalSpace")}
                  </span>
                  <span className="block truncate">{label}</span>
                </span>
              ) : (
                <span className="ledger-switch-label min-w-0 flex-1 truncate text-left">
                  {isGroup && !selection && !inlineHeader ? t("switchSpace") : label}
                </span>
              )}
              <ChevronDown size={15} strokeWidth={2} aria-hidden="true" className="shrink-0" />
            </>
          )}
        </button>
      )}
      {position &&
        createPortal(
          <div
            ref={menu}
            id={menuId}
            role="menu"
            aria-label={t(expanded ? "chooseGroup" : "context")}
            data-ledger-context={isGroup ? "group" : "personal"}
            className={`ledger-switch-menu fixed ${selection ? "z-[170]" : "z-[80]"} overflow-y-auto overscroll-contain rounded-[14px] border border-edge bg-card p-1.5 text-ink shadow-lg`}
            style={position}
            onKeyDown={moveFocus}
          >
            {entries.map((entry, index) => {
              const className = `ledger-switch-option w-full text-left text-label ${entry.key === "manage" ? "ledger-switch-manage" : ""}`;
              const content = (
                <>
                  <entry.icon
                    size={16}
                    strokeWidth={2}
                    fill={entry.key === "personal" ? "currentColor" : "none"}
                    aria-hidden="true"
                    className="shrink-0"
                  />
                  <span className="min-w-0 flex-1 truncate" title={entry.label}>
                    {entry.label}
                  </span>
                  {entry.active && (
                    <Check size={15} strokeWidth={2} aria-hidden="true" className="shrink-0" />
                  )}
                </>
              );
              // Separate Personal from shared ledgers so the list scans as two kinds.
              const heading =
                !expanded &&
                groupEntries.length > 0 &&
                entry.key === groupEntries[0].key &&
                index > 0 ? (
                  <p
                    key="groups-heading"
                    role="presentation"
                    className="ledger-switch-heading text-meta text-muted"
                  >
                    {t("title")}
                  </p>
                ) : null;
              const item = selection ? (
                <button
                  key={entry.key}
                  type="button"
                  role="menuitem"
                  tabIndex={-1}
                  className={className}
                  aria-current={entry.active ? "true" : undefined}
                  disabled={blocked}
                  onClick={() => {
                    closeAndFocus();
                    if (!entry.active)
                      selection.onSelect(entry.key === "personal" ? null : entry.key, entry.label);
                  }}
                >
                  {content}
                </button>
              ) : (
                <Link
                  key={entry.key}
                  role="menuitem"
                  tabIndex={-1}
                  href={entry.href}
                  prefetch={false}
                  aria-current={entry.active ? "page" : undefined}
                  aria-disabled={blocked || undefined}
                  onClick={(event) => void navigate(event, entry)}
                  className={className}
                >
                  {content}
                </Link>
              );
              return heading ? [heading, item] : item;
            })}
            {listStatus !== "ready" && (
              <p role="status" className="px-2 pb-1 pt-2 text-meta text-muted">
                {t(listStatus === "loading" ? "loadingLedgers" : "loadLedgersFailed")}
              </p>
            )}
          </div>,
          document.body,
        )}
    </Popover>
  );
}
