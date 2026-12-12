"use client";
import { ConfirmAction } from "@/components/ui/ConfirmAction";
import { LoadingIndicator } from "@/components/ui/LoadingIndicator";
import { useId, useState } from "react";
import { ImageUp, PenLine, Trash2, Plus } from "lucide-react";
import { FileDropZone, dropPrimaryClass, dropSecondaryClass } from "./FileDropZone";
import { useLocale, useTranslations } from "next-intl";
import { formatBudgetInput, formatMoney, parseMoneyInput } from "@/lib/format";
import { calculatorInput } from "@/lib/calculator";
import type { AppLocale } from "@/lib/locale";
import type { ReceiptDraft } from "@/lib/import/receipt";
import { DatePicker } from "@/components/ui/DatePicker";

type Row = { description: string; amount: string };
/** Receipt source of the import card. Image extraction produces editable local
 * data, then hands off to the existing CSV preview/deduplication/confirmation
 * path instead of writing transactions. Empty state is the shared drop zone so
 * it matches the CSV source; once items exist it becomes the item editor. */
export function ReceiptImport({
  onFile,
}: {
  onFile: (file: File | undefined) => void | Promise<void>;
}) {
  const t = useTranslations("receipt");
  const locale = useLocale() as AppLocale;
  const inputId = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [merchant, setMerchant] = useState("");
  const [date, setDate] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [reviewed, setReviewed] = useState(false);
  const amounts = rows.map((row) => parseMoneyInput(row.amount, locale));
  const sum = amounts.reduce<number>((a, b) => a + (b ?? 0), 0);
  const valid =
    merchant.trim() &&
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    rows.length > 0 &&
    rows.every((r, i) => r.description.trim() && (amounts[i] ?? 0) > 0);
  function changeRows(next: Row[]) {
    setRows(next);
    setReviewed(false);
  }
  async function scan(file?: File) {
    if (!file) return;
    setError("");
    setRows([]);
    setReviewed(false);
    setBusy(true);
    try {
      if (
        !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
        file.size > 5 * 1024 * 1024
      )
        throw Error(t("fileError"));
      const body = new FormData();
      body.append("image", file);
      const response = await fetch("/api/import/receipt", { method: "POST", body });
      const result = await response.json();
      if (!response.ok) throw Error(result.error || t("failed"));
      const draft = result.draft as ReceiptDraft;
      setMerchant(draft.merchant);
      setDate(draft.date);
      setTotal(draft.totalCents);
      setRows(
        draft.items.map((item) => ({
          description: item.description,
          amount: formatBudgetInput(item.amountCents, locale),
        })),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : t("failed"));
    } finally {
      setBusy(false);
    }
  }
  async function preview() {
    if (!valid || !reviewed) return;
    const quote = (value: string) => '"' + value.replace(/"/g, '""') + '"';
    const csv = [
      "Date,Description,Amount,Source,Transaction Type,Category",
      ...rows.map((row, i) =>
        [
          date,
          quote(`${merchant.trim()} · ${row.description.trim()}`.slice(0, 120)),
          `-${calculatorInput(amounts[i]!)}`,
          "Receipt",
          "Expense",
          "",
        ].join(","),
      ),
    ].join("\n");
    await onFile(new File([csv], "receipt-reviewed.csv", { type: "text/csv" }));
    setRows([]);
    setReviewed(false);
  }
  const inputClass =
    "min-h-11 min-w-0 rounded-[10px] border border-edge bg-bg px-3 text-sm text-ink outline-none focus:border-primary";
  return (
    <div className="space-y-3 text-ink">
      {rows.length === 0 && (
        <FileDropZone
          inputId={inputId}
          accept="image/jpeg,image/png,image/webp"
          disabled={busy}
          onFile={(file) => void scan(file)}
          icon={<ImageUp size={24} strokeWidth={2} />}
          title={t("dropTitle")}
          activeTitle={t("dropActive")}
          body={t("hint")}
          hint={t("image")}
          actions={
            <>
              <label
                htmlFor={inputId}
                aria-disabled={busy}
                className={`${dropPrimaryClass} ${busy ? "pointer-events-none opacity-50" : ""}`}
              >
                <ImageUp size={16} strokeWidth={2} /> {t("chooseImage")}
              </label>
              <button
                type="button"
                disabled={busy}
                className={`${dropSecondaryClass} disabled:opacity-50`}
                onClick={() => {
                  setError("");
                  setMerchant("");
                  setDate("");
                  setTotal(null);
                  changeRows([{ description: "", amount: "" }]);
                }}
              >
                <PenLine size={16} strokeWidth={2} /> {t("manual")}
              </button>
            </>
          }
        />
      )}
      {busy && (
        <p role="status" className="flex items-center justify-center gap-2 text-sm text-muted">
          <LoadingIndicator size={16} />
          {t("scanning")}
        </p>
      )}
      {error && (
        <p role="alert" className="text-center text-sm text-danger">
          {error}
        </p>
      )}
      {rows.length > 0 && (
        <>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="grid gap-1 text-sm">
              {t("merchant")}
              <input
                className={inputClass}
                value={merchant}
                maxLength={60}
                onChange={(e) => {
                  setMerchant(e.target.value);
                  setReviewed(false);
                }}
              />
            </label>
            <label className="grid gap-1 text-sm">
              {t("date")}
              <DatePicker
                className={inputClass}
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  setReviewed(false);
                }}
              />
            </label>
          </div>
          <p className="text-sm text-muted">{t("currency")}</p>
          <div className="max-h-80 space-y-2 overflow-y-auto">
            {rows.map((row, i) => (
              <div key={i} className="grid grid-cols-[minmax(0,1fr)_100px_44px] gap-2">
                <input
                  aria-label={t("item", { number: i + 1 })}
                  maxLength={55}
                  value={row.description}
                  className={inputClass}
                  onChange={(e) =>
                    changeRows(
                      rows.map((r, n) => (n === i ? { ...r, description: e.target.value } : r)),
                    )
                  }
                />
                <input
                  aria-label={t("amount", { number: i + 1 })}
                  inputMode="decimal"
                  value={row.amount}
                  className={inputClass}
                  onChange={(e) =>
                    changeRows(rows.map((r, n) => (n === i ? { ...r, amount: e.target.value } : r)))
                  }
                />
                <ConfirmAction
                  type="button"
                  aria-label={t("remove", { number: i + 1 })}
                  className="flex min-h-11 items-center justify-center"
                  onClick={() => changeRows(rows.filter((_, n) => n !== i))}
                >
                  <Trash2 size={16} />
                </ConfirmAction>
              </div>
            ))}
          </div>
          <button
            type="button"
            className="flex min-h-11 items-center gap-2 text-sm font-semibold text-primary"
            onClick={() => changeRows([...rows, { description: "", amount: "" }])}
          >
            <Plus size={16} />
            {t("add")}
          </button>
          <p className="text-sm font-semibold">
            {t("sum")} {formatMoney(sum)}
            {total !== null && (
              <>
                {" "}
                · {t("total")} {formatMoney(total)}
              </>
            )}
          </p>
          {total !== null && sum !== total && (
            <p role="status" className="text-sm text-muted">
              {t("mismatch")}
            </p>
          )}
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={reviewed}
              onChange={(e) => setReviewed(e.target.checked)}
            />
            {t("reviewed")}
          </label>
          <div className="flex flex-wrap justify-end gap-2.5">
            <button type="button" className={dropSecondaryClass} onClick={() => changeRows([])}>
              {t("discard")}
            </button>
            <button
              type="button"
              disabled={!valid || !reviewed}
              onClick={() => void preview()}
              className={`${dropPrimaryClass} disabled:cursor-not-allowed disabled:opacity-40`}
            >
              {t("preview")}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
