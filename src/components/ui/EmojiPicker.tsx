"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { flushSync } from "react-dom";
import {
  Apple,
  Car,
  Flag,
  Hash,
  Lightbulb,
  PawPrint,
  Search,
  Smile,
  Star,
  Volleyball,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import {
  CATEGORY_EMOJIS,
  EMOJI_SECTIONS,
  emojiKey,
  loadEmoji,
  searchEmoji,
  type EmojiEntry,
  type EmojiSection,
} from "@/lib/emoji-catalog";
import { useDesktop } from "@/hooks/useDesktop";
import { useStore } from "@/state/store";
import { entitySymbolForKey } from "./entity-symbol-catalog";

type Section = "suggested" | EmojiSection;
const SECTIONS: readonly Section[] = ["suggested", ...EMOJI_SECTIONS];
const ICONS: Record<Section, LucideIcon> = {
  suggested: Star,
  people: Smile,
  nature: PawPrint,
  food: Apple,
  activities: Volleyball,
  travel: Car,
  objects: Lightbulb,
  symbols: Hash,
  flags: Flag,
};
/** Words such as "rent" or "loyer" that an emoji's own name lacks. */
const budgetWords = (emoji: string) => entitySymbolForKey(emoji)?.terms ?? "";
const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary";

/** Every emoji by section, with search. Suggestions show at once; the rest arrives
 *  with the language file. */
export function EmojiPicker({
  value,
  onChange,
  suggested = CATEGORY_EMOJIS,
  className = "",
}: {
  value: string;
  onChange: (emoji: string) => void;
  suggested?: readonly string[];
  className?: string;
}) {
  const t = useTranslations("iconPicker");
  const locale = useStore((s) => s.locale);
  const desktop = useDesktop();
  const list = useRef<HTMLDivElement>(null);
  const tabs = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [section, setSection] = useState<Section>("suggested");
  const [entries, setEntries] = useState<EmojiEntry[]>([]);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let current = true;
    loadEmoji(locale).then(
      (all) => current && setEntries(all),
      () => current && setFailed(true),
    );
    return () => {
      current = false;
    };
  }, [locale]);

  useEffect(() => {
    // Phones can't fit every tab, so keep the lit one in view.
    const row = tabs.current;
    const tab = row?.children[SECTIONS.indexOf(section)] as HTMLElement | undefined;
    if (row && tab) row.scrollLeft = tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2;
  }, [section]);

  const searching = !!query.trim();
  const results = searching ? searchEmoji(entries, query, budgetWords) : [];
  const names = new Map(entries.map((entry) => [emojiKey(entry.emoji), entry.name]));
  const groups: { id: Section; items: { emoji: string; name: string }[] }[] = [
    {
      id: "suggested",
      items: suggested.map((emoji) => ({ emoji, name: names.get(emojiKey(emoji)) ?? emoji })),
    },
    ...EMOJI_SECTIONS.map((id) => ({
      id,
      items: entries.filter((entry) => entry.section === id),
    })).filter((group) => group.items.length > 0),
  ];

  const heading = (id: Section) =>
    list.current?.querySelector<HTMLElement>(`[data-emoji-section="${id}"]`);
  function show(id: Section) {
    // The sections must be back on the page before one can be scrolled to.
    flushSync(() => {
      setQuery("");
      setSection(id);
    });
    if (list.current) list.current.scrollTop = heading(id)?.offsetTop ?? 0;
  }
  function trackSection() {
    const box = list.current;
    if (!box || searching) return;
    const atEnd = box.scrollTop + box.clientHeight >= box.scrollHeight - 1;
    const passed = groups.filter(
      (group) => atEnd || (heading(group.id)?.offsetTop ?? 0) <= box.scrollTop + 8,
    );
    setSection(passed[passed.length - 1]?.id ?? "suggested");
  }
  /** Arrow keys walk the grid, so Tab doesn't have to pass 1,900 buttons. */
  function moveFocus(event: KeyboardEvent) {
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 0, ArrowUp: 0 }[event.key];
    const buttons = Array.from(list.current?.querySelectorAll<HTMLElement>("button") ?? []);
    const at = buttons.indexOf(document.activeElement as HTMLElement);
    if (step === undefined || at < 0) return;
    event.preventDefault();
    let next = at + step;
    if (!step) {
      const from = buttons[at].getBoundingClientRect();
      const down = event.key === "ArrowDown";
      // The nearest button in the same column, which also crosses section headings.
      const column = buttons.filter((button) => {
        const box = button.getBoundingClientRect();
        return (
          Math.abs(box.left - from.left) < 4 && (down ? box.top > from.top : box.top < from.top)
        );
      });
      next = buttons.indexOf(down ? column[0] : column[column.length - 1]);
    }
    buttons[next]?.focus();
  }
  const grid = (items: { emoji: string; name: string }[], first: boolean) => (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(44px,1fr))]">
      {items.map(({ emoji, name }, index) => {
        const active = emojiKey(emoji) === emojiKey(value);
        return (
          <button
            key={emoji}
            type="button"
            aria-label={name}
            title={name}
            aria-pressed={active}
            tabIndex={first && index === 0 ? 0 : -1}
            onClick={() => onChange(emoji)}
            className={`emoji-glyph flex h-11 items-center justify-center rounded-[10px] text-[24px] ${focusRing} ${active ? "bg-primary-soft" : "hover:bg-track"}`}
          >
            {emoji}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className={`ledger-inline-search flex min-h-0 flex-col ${className}`}>
      <div ref={tabs} className="relative flex shrink-0 overflow-x-auto border-b border-edge">
        {SECTIONS.map((id) => {
          const Icon = ICONS[id];
          const active = !searching && section === id;
          return (
            <button
              key={id}
              type="button"
              aria-label={t(`sections.${id}`)}
              title={t(`sections.${id}`)}
              aria-pressed={active}
              disabled={id !== "suggested" && !entries.length}
              onClick={() => show(id)}
              className={`flex h-11 min-w-11 flex-1 items-center justify-center border-b-2 transition disabled:opacity-50 lg:min-w-0 ${focusRing} ${active ? "border-primary text-ink" : "border-transparent text-muted hover:text-ink"}`}
            >
              <Icon size={17} strokeWidth={2} aria-hidden="true" />
            </button>
          );
        })}
      </div>
      <label className="ledger-search-field my-3 flex min-h-11 shrink-0 items-center gap-2 rounded-[10px] border border-edge bg-card px-3 text-muted focus-within:border-primary">
        <Search size={16} aria-hidden="true" className="shrink-0" />
        <input
          type="search"
          // Phones wait for a tap, so the keyboard doesn't cover the emoji.
          data-initial-focus={desktop ? "" : undefined}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            if (list.current) list.current.scrollTop = 0;
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              list.current?.querySelector("button")?.focus();
            }
            if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
            // Never the surrounding form's Enter.
            event.preventDefault();
            event.stopPropagation();
            if (results[0]) onChange(results[0].emoji);
          }}
          aria-label={t("search")}
          placeholder={t("search")}
          className="ledger-search-input text-control min-h-11 min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-muted"
        />
      </label>
      <div
        ref={list}
        onScroll={trackSection}
        onKeyDown={moveFocus}
        className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain"
      >
        {searching ? (
          results.length ? (
            grid(results, true)
          ) : (
            <p role="status" className="py-6 text-center text-body text-muted">
              {t(entries.length ? "empty" : failed ? "loadFailed" : "loading")}
            </p>
          )
        ) : (
          <>
            {groups.map((group, index) => (
              <section
                key={group.id}
                data-emoji-section={group.id}
                aria-label={t(`sections.${group.id}`)}
              >
                <h3 className="px-1 py-2 text-label font-semibold text-ink">
                  {t(`sections.${group.id}`)}
                </h3>
                {grid(group.items, index === 0)}
              </section>
            ))}
            {!entries.length && (
              <p role="status" className="py-4 text-center text-body text-muted">
                {t(failed ? "loadFailed" : "loading")}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
