"use client";
import { ChevronLeft, X } from "lucide-react";
import { useTranslations } from "next-intl";

const button =
  "flex h-11 w-11 flex-none items-center justify-center rounded-lg text-muted transition hover:bg-card hover:text-ink";

/** Header for the Filters dialog and the lists that open inside it. */
export function FilterDialogHeader({
  title,
  onBack,
  onClose,
}: {
  title: string;
  onBack?: () => void;
  onClose: () => void;
}) {
  const t = useTranslations("txns");
  return (
    <header className="modal-header flex shrink-0 items-center justify-between bg-track px-4 py-3">
      <div className="flex min-w-0 items-center gap-1">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label={t("backToFilters")}
            className={`-ml-2.5 ${button}`}
          >
            <ChevronLeft size={18} strokeWidth={2} />
          </button>
        )}
        <h2 className="min-w-0 break-words text-[17px] font-bold text-ink">{title}</h2>
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label={t("close")}
        className={`-mr-2.5 ${button}`}
      >
        <X size={18} strokeWidth={2} />
      </button>
    </header>
  );
}
