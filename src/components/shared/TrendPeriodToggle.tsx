"use client";

import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { useTranslations } from "next-intl";
import type { TrendPeriod } from "@/lib/reports";

// Labels live in the trends catalog namespace; `web` / `mobile` are key names.
const PERIODS: { value: TrendPeriod; web: string; mobile: string }[] = [
  { value: "month", web: "periodMonth", mobile: "periodMonthShort" },
  { value: "6m", web: "period6m", mobile: "period6mShort" },
  { value: "12m", web: "period12m", mobile: "period12mShort" },
  { value: "ytd", web: "periodYtd", mobile: "periodYtdShort" },
];

/** Segmented control for the Trends reporting period, with full names on desktop and
 *  short ones on phones. The names never say "this" or "last": the arrows beside it can
 *  move to any earlier period. */
export function TrendPeriodToggle({
  period,
  onChange,
}: {
  period: TrendPeriod;
  onChange: (period: TrendPeriod) => void;
}) {
  const t = useTranslations("trends");
  const overview = useTranslations("overview");
  return (
    <SegmentedControl
      label={overview("reportPeriod")}
      value={period}
      onChange={onChange}
      options={PERIODS.map((p) => ({
        value: p.value,
        label: (
          <>
            <span className="lg:hidden">{t(p.mobile)}</span>
            <span className="max-lg:hidden">{t(p.web)}</span>
          </>
        ),
      }))}
      shape="rounded"
      size="slim"
      className="w-full"
    />
  );
}
