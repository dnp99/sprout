"use client";

import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ConfirmAction } from "@/components/ui/ConfirmAction";
import { useFormatters } from "@/i18n/useFormatters";
import type { BankReviewAnswer, BankReviewItem, BankReviewMatch } from "@/lib/bank-sync/dto";
import { ledgerDay } from "@/lib/calendar";

const button =
  "action-button min-h-11 rounded-[10px] px-4 text-body font-semibold disabled:opacity-50";
const primary = `${button} bg-primary text-onprimary`;
const secondary = `${button} border border-edge text-ink`;

/** One bank transaction beside what it might already be, and the answers to it. */
export function BankReviewQuestion({
  item,
  busy,
  onAnswer,
}: {
  item: BankReviewItem;
  busy: boolean;
  onAnswer: (answer: BankReviewAnswer) => void;
}) {
  const t = useTranslations("bankReview");
  const [chosenId, setChosenId] = useState<string | null>(null);
  const chosen = item.matches.find((match) => match.id === chosenId) ?? item.matches.at(0);
  const several = item.matches.length > 1;

  const source = (match: BankReviewMatch) =>
    match.type === "entry"
      ? t("inSprout")
      : match.type === "expense"
        ? t("youPaid", { group: match.groupName ?? "" })
        : t("repaymentIn", { group: match.groupName ?? "" });
  // An unnamed group record still needs something to call it.
  const row = (match: BankReviewMatch) => (
    <Line {...match} merchant={match.merchant || (match.groupName ?? "")} source={source(match)} />
  );

  return (
    <div>
      <Line
        {...item}
        source={
          item.question === "removed"
            ? t("removedByBank", { account: item.accountName })
            : t("fromBank", { account: item.accountName })
        }
      />
      {several ? (
        <fieldset className="mt-2">
          <legend className="sr-only">{t("whichOne")}</legend>
          {item.matches.map((match) => (
            <label key={match.id} className="flex min-h-11 cursor-pointer items-center gap-3">
              <input
                type="radio"
                name={`match-${item.id}`}
                checked={match === chosen}
                onChange={() => setChosenId(match.id)}
                className="h-4 w-4 flex-none accent-primary"
              />
              <span className="min-w-0 flex-1">{row(match)}</span>
            </label>
          ))}
        </fieldset>
      ) : (
        chosen && <div className="mt-2">{row(chosen)}</div>
      )}
      {chosen && <Hint item={item} match={chosen} />}
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <Answers item={item} chosen={chosen} busy={busy} onAnswer={onAnswer} />
      </div>
    </div>
  );
}

/** What choosing this match changes, when that is not obvious. */
function Hint({ item, match }: { item: BankReviewItem; match: BankReviewMatch }) {
  const t = useTranslations("bankReview");
  const fmt = useFormatters();
  let text: ReactNode = null;
  if (match.type === "expense") text = t("shareHint");
  else if (match.amountCents !== item.amountCents)
    text = t("amountHint", { amount: fmt.money(Math.abs(item.amountCents), { forceCents: true }) });
  return text && <p className="mt-2 text-label text-muted">{text}</p>;
}

function Answers({
  item,
  chosen,
  busy,
  onAnswer,
}: {
  item: BankReviewItem;
  chosen: BankReviewMatch | undefined;
  busy: boolean;
  onAnswer: (answer: BankReviewAnswer) => void;
}) {
  const t = useTranslations("bankReview");
  const plain = (label: string, className: string, answer: BankReviewAnswer) => (
    <button type="button" disabled={busy} onClick={() => onAnswer(answer)} className={className}>
      {label}
    </button>
  );
  if (item.question === "removed")
    return (
      <>
        {plain(t("keepIt"), secondary, { action: "keep" })}
        <ConfirmAction
          disabled={busy}
          title={t("deleteTitle", { merchant: item.merchant })}
          message={t("deleteMessage")}
          confirmLabel={t("delete")}
          onClick={() => onAnswer({ action: "leaveOut" })}
          className={`${button} border border-danger text-danger`}
        >
          {t("delete")}
        </ConfirmAction>
      </>
    );
  // What it might have been is gone, so there is nothing left to compare.
  if (!chosen)
    return (
      <>
        {plain(t("add"), primary, { action: "keep" })}
        {plain(t("leaveOut"), secondary, { action: "leaveOut" })}
      </>
    );
  const label = t(
    chosen.type === "entry"
      ? "samePurchase"
      : chosen.type === "expense"
        ? "groupExpense"
        : "groupRepayment",
  );
  return (
    <>
      {item.question === "group" ? (
        // Already in Personal, so this answer deletes a row and must be confirmed.
        <ConfirmAction
          destructive={false}
          disabled={busy}
          title={t("deleteTitle", { merchant: item.merchant })}
          message={t("coveredMessage")}
          confirmLabel={t("delete")}
          onClick={() => onAnswer({ action: "leaveOut" })}
          className={primary}
        >
          {label}
        </ConfirmAction>
      ) : (
        plain(
          label,
          primary,
          chosen.type === "entry"
            ? { action: "same", transactionId: chosen.id }
            : { action: "leaveOut" },
        )
      )}
      {plain(t("keepBoth"), secondary, { action: "keep" })}
    </>
  );
}

function Line({
  source,
  merchant,
  occurredOn,
  amountCents,
}: {
  source: string;
  merchant: string;
  occurredOn: string;
  amountCents: number;
}) {
  const fmt = useFormatters();
  return (
    <span className="flex items-start justify-between gap-3">
      <span className="min-w-0">
        <span className="block break-words text-meta text-muted">
          {source} · {fmt.shortDate(ledgerDay(occurredOn))}
        </span>
        <span className="block break-words text-body font-semibold text-ink">{merchant}</span>
      </span>
      <span className="flex-none pt-4 text-body font-semibold tabular-nums text-ink">
        {fmt.money(amountCents, { signed: true, forceCents: true })}
      </span>
    </span>
  );
}
