"use client";

import { ChevronRight, Pencil, Trash2 } from "lucide-react";
import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { useShallow } from "zustand/react/shallow";
import { ConfirmAction } from "@/components/ui/ConfirmAction";
import { EntitySymbol } from "@/components/ui/EntitySymbol";
import { useFormatters } from "@/i18n/useFormatters";
import type { BusinessActivity } from "@/lib/businesses/activity";
import type { Business } from "@/lib/types";
import { businessTransactionView } from "@/state/business-view";
import { useStore } from "@/state/store";
import { BusinessForm } from "./BusinessForm";

/** One business: open its transactions, edit it in place, or delete it. */
export function BusinessRow({
  business,
  month,
  known,
}: {
  business: Business;
  /** This month's totals; absent when nothing counted this month. */
  month?: BusinessActivity;
  /** False while transactions are missing, so no total is claimed. */
  known: boolean;
}) {
  const { set, removeBusiness } = useStore(
    useShallow((s) => ({ set: s.set, removeBusiness: s.removeBusiness })),
  );
  const t = useTranslations("settingsPage.businesses");
  const fmt = useFormatters();
  const totalsId = useId();
  const [editing, setEditing] = useState(false);
  const [closed, setClosed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { name, emoji, color, transactionCount } = business;

  async function remove() {
    setBusy(true);
    setError("");
    try {
      await removeBusiness(business.id);
    } catch {
      setError(t("error"));
      setBusy(false);
    }
  }

  if (editing)
    return (
      <li className="border-t border-edge py-4 first:border-t-0">
        <BusinessForm
          business={business}
          onDone={() => {
            setEditing(false);
            setClosed(true);
          }}
        />
      </li>
    );

  return (
    <li className="border-t border-edge py-1 first:border-t-0">
      {/* Totals take the full width on phones, where the actions leave little room. */}
      <div className="relative grid min-h-14 grid-cols-[auto_minmax(0,1fr)_auto] content-center items-center gap-x-3 rounded-[10px] py-1 transition hover:bg-track">
        {/* The color is the person's own, so it tints the circle and the icon stays readable. */}
        <span
          aria-hidden="true"
          className="flex h-10 w-10 items-center justify-center rounded-full border text-ink sm:row-span-2"
          style={{
            borderColor: color,
            backgroundColor: `color-mix(in srgb, ${color} 24%, transparent)`,
          }}
        >
          <EntitySymbol emoji={emoji} />
        </span>
        {/* Stretched over the row, so all of it opens the transactions. */}
        <button
          type="button"
          aria-describedby={known ? totalsId : undefined}
          onClick={() => set(businessTransactionView(business.id))}
          className={`flex min-h-11 min-w-0 items-center gap-1 text-left text-body font-semibold text-ink after:absolute after:inset-0 after:content-[''] ${known ? "sm:min-h-0" : "sm:row-span-2"}`}
        >
          <span className="min-w-0 break-words">{name}</span>
          <span className="sr-only">{t("open")}</span>
          <ChevronRight
            size={16}
            strokeWidth={2}
            aria-hidden="true"
            className="flex-none text-muted"
          />
        </button>
        <div className="relative z-10 flex flex-none items-center sm:row-span-2">
          <button
            type="button"
            autoFocus={closed}
            disabled={busy}
            aria-label={t("edit", { name })}
            onClick={() => setEditing(true)}
            className="flex h-11 w-11 flex-none items-center justify-center rounded-[8px] text-muted transition hover:bg-track disabled:opacity-50"
          >
            <Pencil size={15} strokeWidth={2} aria-hidden="true" />
          </button>
          <ConfirmAction
            disabled={busy}
            onClick={() => void remove()}
            aria-label={t("delete", { name })}
            title={t("delete", { name })}
            message={t("deleteMessage", { count: transactionCount ?? 0 })}
            confirmLabel={t("deleteConfirm")}
            className="flex h-11 w-11 flex-none items-center justify-center rounded-[8px] text-danger transition hover:bg-track disabled:opacity-50"
          >
            <Trash2 size={15} strokeWidth={2} aria-hidden="true" />
          </ConfirmAction>
        </div>
        {known && (
          <p
            id={totalsId}
            className="col-span-3 pb-1 text-meta text-muted sm:col-span-1 sm:col-start-2 sm:pb-0"
          >
            {month
              ? t.rich("month", {
                  // A line break never splits a figure from its sign or word.
                  n: (figure) => <span className="whitespace-nowrap">{figure}</span>,
                  income: fmt.money(month.incomeCents),
                  spent: fmt.money(month.expenseCents),
                  net: fmt.money(month.netCents),
                })
              : t("monthEmpty")}
          </p>
        )}
      </div>
      {error && (
        <p role="alert" className="pb-2 text-body text-danger">
          {error}
        </p>
      )}
    </li>
  );
}
