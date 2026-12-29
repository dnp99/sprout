"use client";

import { ArrowRight, MapPin, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { EntitySymbol } from "@/components/ui/EntitySymbol";
import { useFormatters } from "@/i18n/useFormatters";

// Any Monday and Thursday: the picture only needs two different weekdays.
const EXAMPLE_DAYS = ["2026-06-01", "2026-06-04"];
const tile =
  "flex h-16 w-16 flex-col items-center justify-center gap-1 rounded-[10px] border border-edge text-meta text-muted";

/** Home's picture of how a place becomes a frequent spot, for a ledger with no
 * purchases in the window. The words say the same, so the picture is hidden. */
export function FrequentSpotExplainer({ visits }: { visits: number }) {
  const t = useTranslations("overview");
  const { locale } = useFormatters();
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" });
  return (
    <div className="flex flex-col items-center gap-3 py-4 text-center text-body">
      <div aria-hidden="true" className="flex items-center gap-2 text-muted">
        {EXAMPLE_DAYS.map((day, index) => (
          <span key={day} className="contents">
            {index > 0 && <Plus size={16} strokeWidth={2} />}
            <span className={tile}>
              {weekday.format(new Date(`${day}T12:00:00Z`))}
              <EntitySymbol emoji="☕" size={20} />
            </span>
          </span>
        ))}
        <ArrowRight size={16} strokeWidth={2} />
        <span className={`${tile} bg-primary-soft text-primary`}>
          <MapPin size={24} strokeWidth={2} />
        </span>
      </div>
      <div>
        <p className="font-medium text-ink">{t("spotsHowTitle", { count: visits })}</p>
        <p className="text-muted">{t("spotsHowDetail")}</p>
      </div>
    </div>
  );
}
