"use client";

import { useTranslations } from "next-intl";
import { useFormatters } from "@/i18n/useFormatters";
import type { GroupEntry } from "@/lib/groups/dto";
import type { GroupOperation } from "@/lib/groups/validation";
import { recordName } from "@/lib/record-name";
import { useGroupConfirmation } from "./useGroupConfirmation";

/** One confirmed delete for the row menu, details and editor. The dialog names the
 * record because other members lose it too. `run` reports failures itself, so
 * callers only need to know whether the record is gone. */
export function useDeleteEntry(run: (operation: GroupOperation) => Promise<unknown>) {
  const t = useTranslations("groups"),
    txns = useTranslations("txns"),
    fmt = useFormatters();
  const { confirm, confirmation } = useGroupConfirmation();
  /** `onConfirmed` runs before the request, for an editor that closes with its record. */
  const deleteEntry = async (entry: GroupEntry, onConfirmed?: () => void) => {
    const message = t("deleteRecordMessage", {
      name: recordName(entry.merchant || t(entry.kind)),
      amount: fmt.money(Math.abs(entry.amountCents)),
    });
    const wording = { title: t("deleteRecord"), confirmLabel: txns("delete") };
    if (!(await confirm(message, wording))) return false;
    onConfirmed?.();
    try {
      return !!(await run({ type: "void", id: entry.id, version: entry.version, reason: "" }));
    } catch {
      return false;
    }
  };
  return { deleteEntry, confirmation };
}
