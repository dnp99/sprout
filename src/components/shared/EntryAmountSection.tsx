"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Keypad } from "@/components/ui/Keypad";
import { useFormatters } from "@/i18n/useFormatters";
import { AmountEntry } from "./AmountEntry";
import { AmountCalculator } from "./AmountCalculator";
import { ReceiptScanAction, ReceiptScanStatusLine, type useReceiptScanFields } from "./ReceiptScan";

/** The amount with its calculator, receipt scan and (narrow desktop only)
 * numbered keypad. Phones show the amount as the form's headline with both
 * tools as icons beside it; wider layouts keep the labelled field. */
export function EntryAmountSection({
  id,
  mobile,
  desktop,
  cents,
  income,
  invalid,
  receipt: { scan, scanField },
  onKey,
  onApply,
  onNext,
  onTouched,
}: {
  id: string;
  mobile: boolean;
  desktop: boolean;
  cents: number;
  income: boolean;
  invalid: boolean;
  receipt: Pick<ReturnType<typeof useReceiptScanFields>, "scan" | "scanField">;
  onKey: (key: string) => void;
  onApply: (cents: number) => void;
  onNext: () => void;
  onTouched: () => void;
}) {
  const t = useTranslations("addFlow");
  const entry = useTranslations("transactionEntry");
  const required = useTranslations("transactionRequirements");
  const fmt = useFormatters();
  const [keypad, setKeypad] = useState(false);
  const interacted = useRef(false);
  const showKeypad = keypad && !desktop && !mobile;
  const compactLayout = mobile || desktop;
  const layout = mobile
    ? "transaction-amount-display min-h-14 items-center border-transparent px-2 font-bold"
    : desktop
      ? "min-h-11 justify-start border-edge bg-bg px-3 py-1 text-[20px] font-semibold"
      : "min-h-16 justify-center border-transparent py-2 text-[42px] font-bold sm:text-[46px]";
  const field = (
    <div
      {...scanField}
      data-invalid={invalid || undefined}
      className={`transaction-amount-field flex rounded-[10px] border tabular-nums ${layout} ${income ? "text-green" : "text-primary"}`}
    >
      <AmountEntry
        required
        compact={compactLayout}
        label={t("amount")}
        invalid={invalid}
        describedBy={invalid ? `${id}-amount-error` : undefined}
        display={fmt.money(cents, { forceCents: true, signed: income })}
        onKey={onKey}
        onNext={() => {
          if (cents > 0) setKeypad(false);
          onNext();
        }}
        inputMode={showKeypad ? "none" : "numeric"}
      />
    </div>
  );
  return (
    <div
      className="transaction-amount-section space-y-2"
      onPointerDownCapture={() => {
        interacted.current = true;
      }}
      onKeyDownCapture={() => {
        interacted.current = true;
      }}
      // Initial autofocus/focus trapping must not paint an untouched draft red.
      // Mark amount blur only after pointer/keyboard interaction with its controls.
      onBlurCapture={(event) => {
        if (interacted.current && !event.currentTarget.contains(event.relatedTarget)) onTouched();
      }}
    >
      {compactLayout && (
        <AmountCalculator
          cents={cents}
          iconOnly={mobile}
          actions={scan ? <ReceiptScanAction scan={scan} iconOnly /> : undefined}
          onApply={onApply}
        >
          {mobile ? (
            field
          ) : (
            <span className="text-label font-semibold text-muted">
              {t("amount")} <span className="text-danger">*</span>
            </span>
          )}
        </AmountCalculator>
      )}
      {!mobile && field}
      {scan && <ReceiptScanStatusLine scan={scan} />}
      {invalid && (
        <p
          id={`${id}-amount-error`}
          role="alert"
          className="transaction-amount-error text-xs text-danger"
        >
          {required("amountRequired")}
        </p>
      )}
      {!compactLayout && (
        <div className="transaction-keypad-toggle flex gap-2">
          <button
            type="button"
            aria-expanded={keypad}
            aria-controls={`${id}-keypad`}
            onClick={() => setKeypad(!keypad)}
            className="flex min-h-11 flex-1 items-center justify-center rounded-[10px] text-xs font-semibold text-primary hover:bg-track focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          >
            {entry(keypad ? "hideKeypad" : "showKeypad")}
          </button>
        </div>
      )}
      {showKeypad && (
        <div id={`${id}-keypad`} className="transaction-keypad">
          <Keypad onPress={onKey} compact />
        </div>
      )}
    </div>
  );
}
