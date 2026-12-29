"use client";

import { Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useDeferredValue, useEffect, useId, useMemo, useRef, useState } from "react";
import { navIcon, type NavIconId } from "@/components/shared/nav-icons";
import { EntitySymbol } from "@/components/ui/EntitySymbol";
import { Modal } from "@/components/ui/overlays";
import { useFormatters } from "@/i18n/useFormatters";
import {
  quickSearch,
  type QuickCategory,
  type QuickPage,
  type QuickRecord,
} from "@/lib/quick-search";
import { recordName } from "@/lib/record-name";

export interface QuickSearchSource {
  pages: (QuickPage & { icon: NavIconId })[];
  categories: QuickCategory[];
  findRecords: (query: string) => QuickRecord[];
  onPage: (id: string) => void;
  onCategory: (id: string) => void;
  onRecord: (id: string) => void;
  /** Transactions, showing every record that matches. */
  onAllRecords: (query: string) => void;
}

interface Row {
  key: string;
  icon: React.ReactNode;
  label: string;
  detail?: string;
  amountCents?: number;
  open: () => void;
}

/** ⌘K: one field over the open ledger's records, categories and pages. Focus stays
 * in the field; the arrows move through the list and Enter opens the row. */
export function QuickSearch({
  source,
  onClose,
}: {
  source: QuickSearchSource;
  onClose: () => void;
}) {
  const t = useTranslations("quickSearch");
  const fmt = useFormatters();
  const id = useId();
  const list = useRef<HTMLDivElement>(null);
  const [text, setText] = useState("");
  const [picked, setPicked] = useState(0);
  const query = useDeferredValue(text.trim());
  const { pages, categories, findRecords } = source;
  const results = useMemo(
    () => quickSearch(query, { pages, categories, findRecords }),
    [query, pages, categories, findRecords],
  );
  const groups: { key: string; rows: Row[] }[] = [
    {
      key: "pages",
      rows: results.pages.map((page) => {
        const Icon = navIcon(pages.find((item) => item.id === page.id)?.icon ?? "overview", false);
        return {
          key: `page:${page.id}`,
          icon: <Icon size={16} strokeWidth={2} aria-hidden="true" />,
          label: page.label,
          open: () => source.onPage(page.id),
        };
      }),
    },
    {
      key: "categories",
      rows: results.categories.map((category) => ({
        key: `category:${category.id}`,
        icon: <EntitySymbol emoji={category.emoji} size={16} />,
        label: category.path,
        open: () => source.onCategory(category.id),
      })),
    },
    {
      key: "records",
      rows: [
        ...results.records.map((record) => ({
          key: `record:${record.id}`,
          icon: <EntitySymbol emoji={record.emoji} size={16} />,
          label: recordName(record.name),
          detail: [record.category, fmt.txnSearchDate(`${record.date}T12:00:00Z`)]
            .filter(Boolean)
            .join(" · "),
          amountCents: record.amountCents,
          open: () => source.onRecord(record.id),
        })),
        ...(results.recordCount > results.records.length
          ? [
              {
                key: "all",
                icon: <Search size={16} strokeWidth={2} aria-hidden="true" />,
                label: t("seeAll", { count: results.recordCount }),
                open: () => source.onAllRecords(query),
              },
            ]
          : []),
      ],
    },
  ].filter((group) => group.rows.length);
  const rows = groups.flatMap((group) => group.rows);
  const active = Math.min(picked, rows.length - 1);
  const optionId = (index: number) => `${id}-${index}`;
  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView?.({ block: "nearest" });
  }, [active, query]);
  const choose = (row: Row | undefined) => {
    if (!row) return;
    onClose();
    row.open();
  };
  const onKeyDown = (event: React.KeyboardEvent) => {
    // Enter that confirms a Chinese or accented character is not a choice.
    if (event.nativeEvent.isComposing || !rows.length) return;
    const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    if (step) {
      event.preventDefault();
      setPicked((active + step + rows.length) % rows.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      choose(rows[active]);
    }
  };
  let index = -1;
  return (
    <Modal
      title={t("title")}
      width={560}
      onClose={onClose}
      headerAfter={
        <div className="shrink-0 px-6 pt-4">
          <div className="flex min-h-11 items-center gap-2 rounded-[10px] border border-edge bg-bg px-3">
            <Search size={17} className="shrink-0 text-muted" aria-hidden="true" />
            <input
              data-initial-focus
              type="text"
              role="combobox"
              aria-expanded={rows.length > 0}
              aria-controls={`${id}-list`}
              aria-activedescendant={rows.length ? optionId(active) : undefined}
              aria-autocomplete="list"
              aria-label={t("placeholder")}
              placeholder={t("placeholder")}
              autoComplete="off"
              spellCheck={false}
              maxLength={120}
              value={text}
              onChange={(event) => {
                setText(event.target.value);
                setPicked(0);
              }}
              onKeyDown={onKeyDown}
              className="min-h-11 min-w-0 flex-1 bg-transparent text-control text-ink outline-none placeholder:text-muted"
            />
          </div>
          <p aria-live="polite" className="sr-only">
            {query && t("results", { count: rows.length })}
          </p>
        </div>
      }
    >
      {/* One height for every search, so the window doesn't jump while typing. */}
      <div ref={list} className="h-[min(440px,50dvh)]">
        <div id={`${id}-list`} role="listbox" aria-label={t("title")}>
          {groups.map((group) => (
            <div key={group.key} role="group" aria-labelledby={`${id}-${group.key}`}>
              <p
                id={`${id}-${group.key}`}
                role="presentation"
                className="px-3 pb-1 pt-2 text-meta font-medium text-muted"
              >
                {t(group.key)}
              </p>
              {group.rows.map((row) => {
                const at = ++index;
                return (
                  <div
                    key={row.key}
                    id={optionId(at)}
                    role="option"
                    aria-selected={at === active}
                    // Pressing a row must not take focus from the field first.
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseMove={() => at !== active && setPicked(at)}
                    onClick={() => choose(row)}
                    className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-[10px] px-3 py-1.5 ${at === active ? "bg-primary-soft" : ""}`}
                  >
                    <span className="flex w-4 shrink-0 justify-center text-muted">{row.icon}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-body font-medium text-ink">
                        {row.label}
                      </span>
                      {row.detail && (
                        <span className="block truncate text-meta text-muted">{row.detail}</span>
                      )}
                    </span>
                    {row.amountCents !== undefined && (
                      <span
                        className={`shrink-0 text-body font-semibold tabular-nums ${row.amountCents > 0 ? "text-green" : "text-ink"}`}
                      >
                        {fmt.money(row.amountCents, { signed: true })}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
        {!rows.length && (
          <p className="px-3 py-6 text-center text-body text-muted">{t("none", { query })}</p>
        )}
      </div>
    </Modal>
  );
}
