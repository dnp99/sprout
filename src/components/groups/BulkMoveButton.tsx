"use client";

import { Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId } from "react";
import type { useBulkMove } from "./useBulkMove";

export type BulkMove = Pick<ReturnType<typeof useBulkMove>, "open" | "blocked">;

/** Move to group for a selection, on phones and desktop. When nothing selected can
 *  move it stays, disabled, with the reason as text: phones have no hover, and a
 *  button that disappears looks like a missing feature. */
export function BulkMoveButton({
  move: { open, blocked },
  disabled,
  className,
  buttonClassName,
  reasonClassName,
}: {
  move: BulkMove;
  disabled?: boolean;
  className?: string;
  buttonClassName: string;
  reasonClassName?: string;
}) {
  const t = useTranslations("moveToGroup");
  const reasonId = useId();
  if (!open && !blocked) return null;
  return (
    <div className={className}>
      <button
        type="button"
        disabled={disabled || !open}
        onClick={open}
        aria-describedby={blocked && reasonId}
        className={buttonClassName}
      >
        <Users size={14} strokeWidth={2} aria-hidden="true" />
        {t("title")}
      </button>
      {blocked && (
        <p id={reasonId} className={`text-meta text-muted ${reasonClassName ?? ""}`}>
          {t(`blocked.${blocked}`)}
        </p>
      )}
    </div>
  );
}
