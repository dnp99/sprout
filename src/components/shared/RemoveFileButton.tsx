"use client";

import { Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";

/** Icon-only "remove this uploaded file" control for the import file row,
 * shared by desktop and mobile. Muted at rest, red on hover/focus so the
 * destructive intent is clear only when the user reaches for it. It skips
 * `data-destructive-action` on purpose: that marker forces red at rest. */
export function RemoveFileButton({ fileName, onClick }: { fileName: string; onClick: () => void }) {
  const t = useTranslations("importer");
  const label = `${t("remove")} ${fileName}`;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="flex h-11 w-11 flex-none items-center justify-center rounded-[10px] text-muted transition-colors hover:bg-track hover:text-danger focus-visible:text-danger"
    >
      <Trash2 size={17} strokeWidth={2} />
    </button>
  );
}
