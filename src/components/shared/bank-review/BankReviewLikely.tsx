"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Checkbox } from "@/components/ui/Checkbox";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useFormatters } from "@/i18n/useFormatters";
import type { BankReviewItem } from "@/lib/bank-sync/dto";
import { ledgerDay } from "@/lib/calendar";

/** Purchases a group expense almost certainly covers, answered with one button.
 *  Unticked ones stay in the list, or can be kept in Personal right here. */
export function BankReviewLikely({
  items,
  busy,
  onCovered,
  onKeep,
}: {
  items: BankReviewItem[];
  busy: boolean;
  onCovered: (items: BankReviewItem[]) => void;
  onKeep: (id: string) => void;
}) {
  const t = useTranslations("bankReview");
  const fmt = useFormatters();
  const [unticked, setUnticked] = useState<ReadonlySet<string>>(new Set());
  const [confirming, setConfirming] = useState(false);
  const ticked = items.filter((item) => !unticked.has(item.id));
  // The others are still waiting, so Personal has nothing of theirs to delete.
  const inPersonal = ticked.filter((item) => item.question === "group");
  const waiting = ticked.length - inPersonal.length;
  const money = (cents: number) => fmt.money(Math.abs(cents), { forceCents: true });

  const toggle = (id: string) =>
    setUnticked((ids) => {
      const next = new Set(ids);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <section>
      <h3 className="text-body font-semibold text-ink">{t("likely")}</h3>
      <ul className="mt-2 divide-y divide-edge rounded-[10px] border border-edge">
        {items.map((item) => {
          const checked = !unticked.has(item.id);
          return (
            <li key={item.id} className="flex flex-wrap items-center gap-x-3 px-3 sm:flex-nowrap">
              <Checkbox
                checked={checked}
                disabled={busy}
                onChange={() => toggle(item.id)}
                label={`${item.merchant}, ${money(item.amountCents)}`}
                className="min-h-14 min-w-0 grow basis-full gap-3 py-2 sm:basis-0"
              >
                <span className="min-w-0 flex-1">
                  <span className="block break-words text-body font-semibold text-ink">
                    {item.merchant}
                  </span>
                  <span className="block break-words text-meta text-muted">
                    {fmt.shortDate(ledgerDay(item.occurredOn))} ·{" "}
                    {t("youPaid", { group: item.matches[0].groupName ?? "" })}
                  </span>
                </span>
                <span className="flex-none text-body font-semibold tabular-nums text-ink">
                  {fmt.money(item.amountCents, { signed: true, forceCents: true })}
                </span>
              </Checkbox>
              {!checked && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onKeep(item.id)}
                  className="mb-3 ml-7 min-h-11 flex-none sm:my-0 sm:ml-0 rounded-[10px] border border-edge px-3 text-label font-semibold text-ink disabled:opacity-50"
                >
                  {t("keepBoth")}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        disabled={busy || !ticked.length}
        onClick={() => setConfirming(true)}
        className="action-button mt-3 min-h-11 w-full rounded-[10px] bg-primary px-4 text-body font-semibold text-onprimary disabled:opacity-50"
      >
        {ticked.length ? t("covered", { count: ticked.length }) : t("tickSome")}
      </button>
      {confirming && (
        <ConfirmDialog
          title={
            inPersonal.length
              ? t("removeTitle", { count: inPersonal.length })
              : t("leaveOutTitle", { count: waiting })
          }
          message={[
            inPersonal.length &&
              t("removeAmount", {
                amount: money(inPersonal.reduce((sum, item) => sum + item.amountCents, 0)),
              }),
            waiting && t("waitingLeftOut", { count: waiting }),
            t("groupUnchanged"),
          ]
            .filter(Boolean)
            .join(" ")}
          confirmLabel={inPersonal.length ? t("remove") : t("leaveOut")}
          cancelLabel={t("cancel")}
          destructive={inPersonal.length > 0}
          onCancel={() => setConfirming(false)}
          onConfirm={() => {
            setConfirming(false);
            onCovered(ticked);
          }}
        />
      )}
    </section>
  );
}
