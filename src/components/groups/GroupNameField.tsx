"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { EmojiPickerButton } from "@/components/ui/EmojiPickerButton";
import {
  DEFAULT_GROUP_EMOJI,
  GROUP_EMOJIS,
  GROUP_NAME_MAX_LENGTH,
  joinGroupName,
  splitGroupName,
} from "@/lib/groups/group-name";
import { inputClass } from "./ui";

/** Icon and name inputs shared by create and rename. They are edited apart but
 * reported as the single stored name (see `splitGroupName`). */
export function GroupNameField({
  value,
  onChange,
}: {
  value: string;
  onChange: (name: string) => void;
}) {
  const t = useTranslations("groups");
  const inputId = useId();
  // Kept here rather than re-read from `value`, so an emoji typed at the start of
  // the name does not jump out of the input mid-edit.
  const [{ emoji, label }, setDraft] = useState(() => splitGroupName(value));

  function update(next: { emoji: string | null; label: string }) {
    setDraft(next);
    onChange(joinGroupName(next.emoji, next.label));
  }

  return (
    <div className="grid min-w-0 gap-1.5">
      <label htmlFor={inputId} className="text-[12px] font-semibold text-muted">
        {t("name")}
      </label>
      <div className="flex gap-2">
        <EmojiPickerButton
          value={emoji ?? DEFAULT_GROUP_EMOJI}
          suggested={GROUP_EMOJIS}
          label={t("chooseEmoji")}
          onChange={(choice) =>
            update({ emoji: choice === DEFAULT_GROUP_EMOJI ? null : choice, label })
          }
        />
        <input
          id={inputId}
          required
          maxLength={GROUP_NAME_MAX_LENGTH}
          value={label}
          className={inputClass}
          onChange={(e) => update({ emoji, label: e.target.value })}
        />
      </div>
    </div>
  );
}
