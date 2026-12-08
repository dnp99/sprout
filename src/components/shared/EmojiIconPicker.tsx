"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Search } from "lucide-react";
import { EntitySymbol } from "@/components/ui/EntitySymbol";
import { entitySymbolForKey, searchEntitySymbols } from "@/components/ui/entity-symbol-catalog";
import { Modal } from "@/components/ui/overlays";

export function EmojiIconPicker({
  value,
  onChange,
  compact = false,
}: {
  value: string;
  onChange: (emoji: string) => void;
  compact?: boolean;
}) {
  const t = useTranslations("iconPicker");
  const [query, setQuery] = useState("");
  const grid = useRef<HTMLDivElement>(null);
  const options = searchEntitySymbols(query);
  const selected = entitySymbolForKey(value);

  return (
    <div className="space-y-3">
      <label className="flex min-h-11 items-center gap-2 rounded-[10px] border border-edge bg-card px-3 text-muted focus-within:border-primary">
        <Search size={16} aria-hidden="true" className="shrink-0" />
        <input
          type="search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            if (grid.current) grid.current.scrollTop = 0;
          }}
          aria-label={t("search")}
          placeholder={t("search")}
          className="text-control min-h-11 min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-muted"
        />
      </label>
      <div
        ref={grid}
        className={`overflow-y-auto pr-1 ${compact ? "h-32" : "icon-palette-results"}`}
      >
        {options.length === 0 ? (
          <p role="status" className="py-4 text-body text-muted">
            {t("empty")}
          </p>
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(44px,1fr))] gap-2">
            {options.map((option) => {
              const active = selected === option;
              return (
                <button
                  key={option.key}
                  type="button"
                  aria-label={option.name}
                  title={option.name}
                  aria-pressed={active}
                  onClick={() => onChange(active ? value : option.key)}
                  className={`icon-palette-option flex min-h-11 items-center justify-center rounded-[12px] border-[1.5px] transition focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary ${
                    active ? "border-primary bg-primary-soft" : "border-edge hover:border-muted"
                  }`}
                >
                  <EntitySymbol emoji={option.key} />
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

/** Compact trigger for forms that should not expose a large picker inline.
 *  The palette lives in the same shared component as the category editor. */
export function EmojiIconPickerButton({
  value,
  onChange,
  title,
  ariaLabel,
  color,
  round = false,
}: {
  value: string;
  onChange: (emoji: string) => void;
  title: string;
  ariaLabel: string;
  color?: string;
  round?: boolean;
}) {
  const [open, setOpen] = useState(false);

  function choose(emoji: string) {
    onChange(emoji);
    setOpen(false);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={ariaLabel}
        style={color ? { color } : undefined}
        className={`flex h-11 w-11 flex-none items-center justify-center text-[19px] transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${round ? "rounded-full hover:bg-track" : "rounded-[10px] border border-edge bg-track hover:border-primary"}`}
      >
        <EntitySymbol emoji={value} />
      </button>
      {open && (
        <Modal title={title} onClose={() => setOpen(false)} width={680}>
          <div className="mt-4">
            <EmojiIconPicker value={value} onChange={choose} />
          </div>
        </Modal>
      )}
    </>
  );
}
