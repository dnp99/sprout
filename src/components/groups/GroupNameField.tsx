"use client";

import { useId, useRef, useState } from "react";
import { SmilePlus } from "lucide-react";
import { useTranslations } from "next-intl";
import { Modal } from "@/components/ui/overlays";
import {
  GROUP_NAME_EMOJIS,
  GROUP_NAME_MAX_LENGTH,
  insertIntoGroupName,
} from "@/lib/groups/group-name";
import { inputClass } from "./ui";

/** Group name input shared by create and rename. Emojis become part of the name, so
 * they appear wherever the name does without a separate icon to store. */
export function GroupNameField({
  value,
  onChange,
}: {
  value: string;
  onChange: (name: string) => void;
}) {
  const t = useTranslations("groups");
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  // The dialog takes focus, so remember where the person was typing. Until they
  // touch the field, an emoji goes at the end of the name.
  const [selection, setSelection] = useState<[number, number] | null>(null);
  const [open, setOpen] = useState(false);

  const insertion = (emoji: string) => {
    const [start, end] = selection ?? [value.length, value.length];
    return insertIntoGroupName(value, emoji, start, end);
  };

  function choose(emoji: string) {
    const next = insertion(emoji);
    if (!next) return;
    onChange(next.name);
    setOpen(false);
    setSelection([next.caret, next.caret]);
    // Closing returns focus to the button; move it on to the name afterwards.
    requestAnimationFrame(() => {
      input.current?.focus();
      input.current?.setSelectionRange(next.caret, next.caret);
    });
  }

  return (
    <div className="grid min-w-0 gap-1.5">
      <label htmlFor={inputId} className="text-[12px] font-semibold text-muted">
        {t("name")}
      </label>
      <div className="flex gap-2">
        <input
          ref={input}
          id={inputId}
          required
          maxLength={GROUP_NAME_MAX_LENGTH}
          value={value}
          className={inputClass}
          onChange={(e) => onChange(e.target.value)}
          onBlur={(e) => {
            const { selectionStart, selectionEnd, value: text } = e.currentTarget;
            setSelection([selectionStart ?? text.length, selectionEnd ?? text.length]);
          }}
        />
        <button
          type="button"
          aria-label={t("addEmoji")}
          title={t("addEmoji")}
          aria-haspopup="dialog"
          onClick={() => setOpen(true)}
          className="flex h-11 w-11 flex-none items-center justify-center rounded-[10px] border border-edge bg-card text-muted transition hover:bg-track hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        >
          <SmilePlus size={17} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>
      {open && (
        <Modal title={t("addEmoji")} onClose={() => setOpen(false)} width={420}>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(44px,1fr))] gap-1">
            {/* Screen readers announce each emoji's own name in the reader's language. */}
            {GROUP_NAME_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                disabled={!insertion(emoji)}
                onClick={() => choose(emoji)}
                className="flex min-h-11 items-center justify-center rounded-[10px] text-[22px] transition hover:bg-track focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary disabled:opacity-40"
              >
                {emoji}
              </button>
            ))}
          </div>
        </Modal>
      )}
    </div>
  );
}
