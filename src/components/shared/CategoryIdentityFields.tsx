"use client";
import { CATEGORY_NAME_MAX_LENGTH } from "@/lib/categories/validation";
import { useTranslations } from "next-intl";
import { useId } from "react";
import { EmojiPickerButton } from "@/components/ui/EmojiPickerButton";

/** Category editors in both ledgers and Personal businesses share identity controls while keeping ledger data independent. */
export function CategoryIdentityFields({
  name,
  emoji,
  onName,
  onEmoji,
  disabled,
  placeholder,
  autoFocus,
}: {
  name: string;
  emoji: string;
  onName: (value: string) => void;
  onEmoji: (value: string) => void;
  disabled?: boolean;
  placeholder?: string;
  /** For forms opened in place, where no dialog moves focus into them. */
  autoFocus?: boolean;
}) {
  const t = useTranslations("groups");
  const nameId = useId();
  return (
    <fieldset disabled={disabled} className="space-y-4">
      {/* The search classes give a compound field one focus ring, not a second one inside. */}
      <div className="ledger-inline-search grid min-w-0 gap-1.5">
        <label htmlFor={nameId} className="text-[12px] font-semibold text-muted">
          {t("iconAndName")}
        </label>
        <div className="ledger-search-field flex min-w-0 rounded-[10px] border border-edge bg-card focus-within:border-primary">
          <EmojiPickerButton joined value={emoji} onChange={onEmoji} label={t("icon")} />
          <input
            id={nameId}
            aria-label={t("name")}
            required
            autoFocus={autoFocus}
            placeholder={placeholder ?? t("categoryNameHint")}
            maxLength={CATEGORY_NAME_MAX_LENGTH}
            value={name}
            onChange={(e) => onName(e.target.value)}
            className="ledger-search-input text-control min-h-11 min-w-0 flex-1 rounded-r-[9px] bg-transparent px-3 text-ink outline-none placeholder:text-muted"
          />
        </div>
      </div>
    </fieldset>
  );
}
