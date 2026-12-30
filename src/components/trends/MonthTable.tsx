"use client";

import { useTranslations } from "next-intl";
import { useFormatters } from "@/i18n/useFormatters";

/** The amounts behind a monthly chart, month by month, and their totals. */
export function MonthTable({
  columns,
  rows,
}: {
  columns: { label: string; signed?: boolean }[];
  rows: { key: string; cents: number[] }[];
}) {
  const t = useTranslations("trendsPage");
  const fmt = useFormatters();
  const amounts = (cents: number[]) =>
    cents.map((value, index) => (
      <td key={index} className="whitespace-nowrap py-2.5 pl-3 text-right">
        {fmt.money(value, { signed: columns[index].signed })}
      </td>
    ));
  return (
    <div className="mt-5 overflow-x-auto">
      <table className="w-full text-label tabular-nums text-ink">
        <thead>
          <tr className="text-meta text-muted">
            <th scope="col" className="pb-1.5 text-left font-medium">
              {t("month")}
            </th>
            {columns.map(({ label }) => (
              <th key={label} scope="col" className="pb-1.5 pl-3 text-right font-medium">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ key, cents }) => (
            <tr key={key} className="border-t border-edge">
              <th scope="row" className="py-2.5 text-left font-medium">
                {fmt.monthKey(key)}
              </th>
              {amounts(cents)}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t border-edge font-semibold">
            <th scope="row" className="py-2.5 text-left font-semibold">
              {t("pieTotal")}
            </th>
            {amounts(
              columns.map((_, index) => rows.reduce((sum, row) => sum + row.cents[index], 0)),
            )}
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
