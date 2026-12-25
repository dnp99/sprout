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
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { usePathname, useSearchParams, useRouter } from "next/navigation";
import { Check, ChevronDown, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useStore } from "@/state/store";
import { moveMenuFocus } from "@/lib/menu-focus";
import { GroupEmoji, PersonalEmoji } from "@/components/ui/LedgerEmoji";
import { splitGroupName } from "@/lib/groups/group-name";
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
  icon: ReactNode;
  /** The stored name of a group, emoji included. */
  groupName?: string;
};

/** Route-derived selection keeps financial context independent of menu state. */
export function ContextSwitch({
  group = false,
  groupName,
  desktop = false,
  collapsed = false,
  disabled = false,
  beforeNavigate,
  selection,
}: {
  group?: boolean;
  groupName?: string;
  desktop?: boolean;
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
  const listReady = useStore((s) => s.groupListReady);
  const load = useStore((s) => s.loadGroupList);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const [position, setPosition] = useState<{
    left: number;
    top: number;
    width: number;
    maxHeight: number;
  } | null>(null);
  const [listFailed, setListFailed] = useState(false);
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
  const label = isGroup ? splitGroupName(currentName).label : t("personal");
  const namedGroup = Boolean(isGroup && id && name);
  const knownGroups = id && !membership ? [{ id, name: currentName }, ...list] : list;
  const personal: LedgerLink = {
    key: "personal",
    label: t("personal"),
    href: personalContextPath(section),
    active: !isGroup,
    icon: <PersonalEmoji />,
  };
  const groupEntries: LedgerLink[] = knownGroups
    .filter((item) => !selection || !("archivedAt" in item) || !item.archivedAt)
    .map((item) => ({
      key: item.id,
      label: splitGroupName(item.name).label,
      groupName: item.name,
      icon: <GroupEmoji name={item.name} />,
      href: groupContextPath(item.id, section),
      active: item.id === id,
    }));
  const manage: LedgerLink = {
    key: "manage",
    label: t("manageGroups"),
    href: `/groups?manage=1${section === "overview" ? "" : `&section=${encodeURIComponent(section)}`}`,
    active: pathname === "/groups" && search.get("manage") === "1",
    icon: <Plus size={16} strokeWidth={2} aria-hidden="true" className="shrink-0" />,
  };
  const entries: LedgerLink[] = [personal, ...groupEntries, ...(!selection ? [manage] : [])];
  const loadingGroups = !listReady && !listFailed;

  const dismiss = useCallback(() => setPosition(null), []);

  function closeAndFocus() {
    trigger.current?.focus();
    dismiss();
  }

  // Ask for the groups as soon as the switcher is on screen, so the menu opens
  // complete instead of growing under the reader's finger.
  useEffect(() => {
    if (!listReady) void load().catch(() => {});
  }, [listReady, load]);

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
    // Refresh quietly behind the list already shown. Only a first load that
    // fails says so; a failed refresh keeps the known groups.
    setListFailed(false);
    void load().catch(() => setListFailed(true));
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
    if (open) dismiss();
    else show(anchor);
  }

  function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape" || event.key === "Tab") {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
      }
      closeAndFocus();
      return;
    }
    moveMenuFocus(event, menu.current);
  }

  return (
    <Popover
      open={open}
      onClose={dismiss}
      portalBoundary={menu}
      className={desktop ? "relative w-full" : "ledger-switch-mobile relative min-w-0 max-w-full"}
    >
      <button
        ref={trigger}
        type="button"
        aria-label={t("switchLedger", {
          name: namedGroup ? t("groupContext", { name: label }) : label,
        })}
        title={label}
        data-ledger-kind={isGroup ? "group" : "personal"}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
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
        {isGroup ? <GroupEmoji name={currentName} /> : <PersonalEmoji />}
        {!collapsed && (
          <>
            {desktop ? (
              // The rail has room to name the space; a generic "Switch" made
              // the current Personal/Group context unreadable at a glance.
              <span className="ledger-switch-label min-w-0 flex-1 text-left">
                {/* A group's name doesn't say it is a group. "Personal", and "Groups" on
                    the page listing them, speak for themselves. */}
                {namedGroup && (
                  <span className="ledger-switch-kind block truncate">{t("groupSpace")}</span>
                )}
                <span className="block truncate">{label}</span>
              </span>
            ) : (
              <span className="ledger-switch-label min-w-0 flex-1 truncate text-left">{label}</span>
            )}
            <ChevronDown size={15} strokeWidth={2} aria-hidden="true" className="shrink-0" />
          </>
        )}
      </button>
      {position &&
        createPortal(
          <div
            ref={menu}
            id={menuId}
            role="menu"
            aria-label={t("context")}
            data-ledger-context={isGroup ? "group" : "personal"}
            className={`ledger-switch-menu fixed ${selection ? "z-[170]" : "z-[80]"} overflow-y-auto overscroll-contain rounded-[14px] border border-edge bg-card p-1.5 text-ink shadow-lg`}
            style={position}
            onKeyDown={moveFocus}
          >
            {entries.map((entry, index) => {
              // A first open that outruns the request holds one group's place.
              const placeholder =
                loadingGroups && !groupEntries.length && entry.key === "personal" ? (
                  <div key="groups-loading" role="status" aria-label={t("loadingLedgers")}>
                    <p aria-hidden="true" className="ledger-switch-heading text-meta text-muted">
                      {t("title")}
                    </p>
                    <div aria-hidden="true" className="ledger-switch-option">
                      <span className="skeleton-fill h-4 w-4 shrink-0 rounded" />
                      <span className="skeleton-fill h-3 w-2/5 rounded" />
                    </div>
                  </div>
                ) : null;
              const className = `ledger-switch-option w-full text-left text-label ${entry.key === "manage" ? "ledger-switch-manage" : ""}`;
              const content = (
                <>
                  {entry.icon}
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
                groupEntries.length > 0 && entry.key === groupEntries[0].key && index > 0 ? (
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
                      selection.onSelect(
                        entry.key === "personal" ? null : entry.key,
                        entry.groupName ?? entry.label,
                      );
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
              return [heading, item, placeholder];
            })}
            {!listReady && listFailed && (
              <p role="status" className="px-2 pb-1 pt-2 text-meta text-muted">
                {t("loadLedgersFailed")}
              </p>
            )}
          </div>,
          document.body,
        )}
    </Popover>
  );
}
