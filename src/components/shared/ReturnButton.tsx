import { ArrowLeft } from "lucide-react";
import { useTranslations } from "next-intl";

export const returnClass =
  "mb-2 flex min-h-11 items-center gap-2 text-body font-medium text-muted hover:text-ink";

/** Back to the page whose link opened this one. Show it only when `readReturn()` says so. */
export function ReturnButton({
  disabled,
  className = "",
}: {
  disabled?: boolean;
  className?: string;
}) {
  const t = useTranslations("settingsNavigation");
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => window.history.back()}
      className={`${returnClass} ${className}`}
    >
      <ArrowLeft size={16} />
      {t("return")}
    </button>
  );
}
