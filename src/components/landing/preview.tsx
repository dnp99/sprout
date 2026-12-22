import { EntitySymbol } from "@/components/ui/EntitySymbol";
import { formatMoney } from "@/lib/format";
import type { AppLocale } from "@/lib/locale";

/** Building blocks for product previews on the landing and login pages. They are
 *  live markup rather than screenshots, so they follow the visitor's theme and
 *  can't show an old version of the app. All names and amounts are fictional. */

/** One ledger record. `isNew` plays the arrival highlight once. */
export function PreviewRow({
  emoji,
  name,
  detail,
  amountCents,
  isNew = false,
  locale,
}: {
  emoji: string;
  name: string;
  detail: string;
  amountCents: number;
  isNew?: boolean;
  locale?: AppLocale;
}) {
  return (
    <div className={`flex items-center gap-3 px-4 py-3 ${isNew ? "landing-row-new" : ""}`}>
      <span className="flex w-6 flex-none justify-center text-ink">
        <EntitySymbol emoji={emoji} size={17} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-semibold text-ink">{name}</span>
        <span className="block truncate text-meta text-muted">{detail}</span>
      </span>
      <span
        className={`flex-none text-[14px] font-semibold tabular-nums ${amountCents > 0 ? "text-green" : "text-ink"}`}
      >
        {formatMoney(amountCents, { signed: true, forceCents: true, locale })}
      </span>
    </div>
  );
}

/** Share of a budget used. Decorative: the figures beside it carry the meaning. */
export function PreviewBar({ percent, over = false }: { percent: number; over?: boolean }) {
  return (
    <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-track">
      <div
        className={`landing-bar h-full rounded-full ${over ? "bg-danger" : "bg-primary"}`}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}
