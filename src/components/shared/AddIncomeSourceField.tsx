"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { transactionInputClass } from "./TransactionEntryForm";

/** Each ledger supplies its own write; the new source is selected in-place. */
export function AddIncomeSourceField({
  onCreate,
  disabled,
}: {
  onCreate: (name: string) => Promise<void>;
  disabled?: boolean;
}) {
  const t = useTranslations("settingsPage.incomeSources");
  const label = useTranslations("budget");
  const common = useTranslations("txns");
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  useEffect(() => {
    if (open) input.current?.focus();
    else if (restoreFocus.current) trigger.current?.focus();
  }, [open]);
  async function save() {
    if (busy || disabled || !name.trim()) return;
    setBusy(true);
    setError("");
    try {
      await onCreate(name.trim());
      setName("");
      setOpen(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("error"));
    } finally {
      setBusy(false);
    }
  }
  return open ? (
    <div className="mt-2 space-y-2">
      <input
        ref={input}
        aria-label={t("placeholder")}
        placeholder={t("placeholder")}
        value={name}
        maxLength={60}
        disabled={busy || disabled}
        onChange={(event) => setName(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            void save();
          }
        }}
        className={transactionInputClass}
      />
      {error && (
        <p role="alert" className="text-meta text-danger">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <button
          type="button"
          disabled={busy || disabled || !name.trim()}
          onClick={() => void save()}
          className="action-button min-h-11 rounded-[8px] bg-primary px-3 text-control font-semibold text-onprimary disabled:opacity-50"
        >
          {t("add")}
        </button>
        <button
          type="button"
          disabled={busy || disabled}
          onClick={() => {
            setOpen(false);
            setError("");
          }}
          className="action-button min-h-11 rounded-[8px] border border-edge px-3 text-control"
        >
          {common("cancel")}
        </button>
      </div>
    </div>
  ) : (
    <button
      ref={trigger}
      type="button"
      disabled={disabled}
      onClick={() => {
        restoreFocus.current = true;
        setOpen(true);
      }}
      className="min-h-11 rounded-[8px] px-2 text-control font-medium text-primary hover:bg-track"
    >
      {label("addIncomeSource")}
    </button>
  );
}
