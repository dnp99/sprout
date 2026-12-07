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
  collapsed = false,
  disabled = false,
  beforeNavigate,
}: {
  group?: boolean;
  groupName?: string;
  desktop?: boolean;
  collapsed?: boolean;
  disabled?: boolean;
  beforeNavigate?: () => boolean | Promise<boolean>;
}) {
  const t = useTranslations("groups");
  const pathname = usePathname();
  const router = useRouter();
  const search = useSearchParams();
  const list = useStore((s) => s.groupList);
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
  const [listStatus, setListStatus] = useState<"loading" | "ready" | "error">("loading");
  const [pending, startTransition] = useTransition();
  const [checking, setChecking] = useState(false);
  const inFlight = useRef(false);
  const blocked = disabled || pending || checking;
  const open = position !== null;
  const section = contextSection(pathname, search.get("section"));
  const id = group ? pathname.split("/")[2] : undefined;
  const membership = list.find((item) => item.id === id);
  const name = groupName || membership?.name;
  const currentName = name || t("title");
  const label = group ? currentName : t("personal");
  const namedGroup = Boolean(group && id && name);
  const Icon = group ? Users : UserRound;
  const knownGroups = id && !membership ? [{ id, name: currentName }, ...list] : list;
  const entries: LedgerLink[] = [
    {
      key: "personal",
      label: t("personal"),
      href: personalContextPath(section),
      active: !group,
      icon: UserRound,
    },
    ...knownGroups.map((item) => ({
      key: item.id,
      label: item.name,
      href: groupContextPath(item.id, section),
      active: item.id === id,
      icon: Users,
    })),
    {
      key: "manage",
      label: t("manageGroups"),
      href: `/groups?manage=1${section === "overview" ? "" : `&section=${encodeURIComponent(section)}`}`,
      active: pathname === "/groups" && search.get("manage") === "1",
      icon: Plus,
    },
  ];

  const dismiss = useCallback(() => setPosition(null), []);
  function closeAndFocus() {
    dismiss();
    trigger.current?.focus();
  }

  useEffect(() => {
    if (!pending && !checking) inFlight.current = false;
  }, [pending, checking]);

  useEffect(() => {
    if (!open) return;
    const current = menu.current?.querySelector<HTMLElement>('[aria-current="page"]');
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

  function show() {
    if (blocked || !trigger.current) return;
    const rect = trigger.current.getBoundingClientRect();
    const width = Math.min(268, window.innerWidth - 24);
    setPosition({
      left: Math.max(12, Math.min(rect.left, window.innerWidth - width - 12)),
      top: rect.bottom + 6,
      width,
      maxHeight: Math.max(44, window.innerHeight - rect.bottom - 18),
    });
    setListStatus("loading");
    void load().then(
      () => setListStatus("ready"),
      () => setListStatus("error"),
    );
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

  function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape" || event.key === "Tab") {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
      }
      closeAndFocus();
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
        data-ledger-kind={group ? "group" : "personal"}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-busy={pending || checking}
        disabled={disabled}
        aria-disabled={blocked || undefined}
        onClick={() => (open ? dismiss() : show())}
        onKeyDown={(event) => {
          if (!open && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
            event.preventDefault();
            show();
          }
        }}
        className={`ledger-switch-trigger text-label ${desktop ? "ledger-switch-rail w-full rounded-[10px]" : "ledger-switch-badge max-w-full rounded-full"} ${collapsed ? "justify-center" : ""}`}
      >
        <Icon
          size={16}
          strokeWidth={2}
          fill={group ? "none" : "currentColor"}
          aria-hidden="true"
          className="shrink-0"
        />
        {!collapsed && (
          <>
            <span className="ledger-switch-label min-w-0 flex-1 truncate text-left">
              {group ? t("switchSpace") : label}
            </span>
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
            data-ledger-context={group ? "group" : "personal"}
            className="ledger-switch-menu fixed z-[80] overflow-y-auto overscroll-contain rounded-[14px] border border-edge bg-card p-1.5 text-ink shadow-lg"
            style={position}
            onKeyDown={moveFocus}
          >
            {entries.map((entry) => (
              <Link
                key={entry.key}
                role="menuitem"
                tabIndex={-1}
                href={entry.href}
                prefetch={false}
                aria-current={entry.active ? "page" : undefined}
                aria-disabled={blocked || undefined}
                onClick={(event) => void navigate(event, entry)}
                className={`ledger-switch-option text-label ${entry.key === "manage" ? "ledger-switch-manage" : ""}`}
              >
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
              </Link>
            ))}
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
