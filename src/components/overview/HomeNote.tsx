"use client";
import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useShallow } from "zustand/react/shallow";
import { Sprout, X } from "lucide-react";
import { useStore } from "@/state/store";
import { useBudgetForMonth } from "@/hooks/useMonthBudget";
import { useFormatters } from "@/i18n/useFormatters";
import { noteFacts, type NoteInput } from "@/lib/home-notes/facts";
import { groupNoteFacts } from "@/lib/home-notes/group-facts";
import { chooseNote, recordNote } from "@/lib/home-notes/history";
import { importJoke } from "@/lib/home-notes/import-joke";
import { forgetImport, noteLedger, pendingImport } from "@/lib/home-notes/pending-import";
import { persistNoteHistory, readNoteHistory } from "@/lib/home-notes/storage";
import { useToast } from "@/components/ui/Toast";

type NoteSource = Omit<NoteInput, "visits"> & { loading: boolean };
const IMPORT_JOKE_MS = 10_000;

/** Personal Home's note, from the signed-in person's own records. The phone and
 * desktop Homes are both mounted; only the `visible` one may joke about an import. */
export function HomeNote({ today, visible }: { today: string; visible: boolean }) {
  const source = useStore(
    useShallow((s) => ({
      budgetCents: s.summary.budgetCents,
      transactions: s.transactions,
      loading: s.transactionsLoading,
      categories: s.categories,
    })),
  );
  const budgetFor = useBudgetForMonth();
  return <DailyNote {...source} budgetFor={budgetFor} today={today} visible={visible} />;
}

/** One friendly line about recorded history, at most once a day per ledger.
 * Everything is worked out on this device, and nothing about the spending is sent
 * anywhere. With a `groupId` it uses the group's own jokes and history. The first Home
 * after an import gets a joke about that import as a toast, in place of the note. */
export function DailyNote({
  groupId,
  loading,
  transactions,
  categories,
  budgetCents,
  budgetFor,
  today,
  visible = true,
}: NoteSource & { groupId?: string; visible?: boolean }) {
  const { enabled, userId } = useStore(
    useShallow((s) => ({ enabled: s.homeNotes, userId: s.user?.id })),
  );
  const t = useTranslations("homeNotes");
  const fmt = useFormatters();
  const { showToast } = useToast();
  const [dismissed, setDismissed] = useState("");
  const ready = enabled && !!userId && !loading;
  const ledger = noteLedger(`${userId}`, groupId);
  const joke = useMemo(() => {
    const imported = ready && visible ? pendingImport(ledger) : undefined;
    if (!imported) return null;
    return importJoke({ imported, transactions, categories, budgetCents, today, seed: ledger });
  }, [ready, visible, ledger, transactions, categories, budgetCents, today]);
  const toast = joke && joke !== "wait" ? joke : null;
  const note = useMemo(() => {
    // Two jokes at once is one too many.
    if (!ready || toast) return null;
    const history = readNoteHistory(ledger);
    const facts = (groupId ? groupNoteFacts : noteFacts)({
      transactions,
      categories,
      budgetCents,
      budgetFor,
      today,
      visits: history.visits,
    });
    return chooseNote(facts, history, today, ledger);
  }, [ready, toast, ledger, groupId, transactions, categories, budgetCents, budgetFor, today]);
  useEffect(() => {
    if (ready) persistNoteHistory(ledger, recordNote(readNoteHistory(ledger), today, note));
  }, [ready, ledger, today, note]);
  useEffect(() => {
    if (!toast || !pendingImport(ledger)) return;
    forgetImport(ledger);
    persistNoteHistory(ledger, { ...readNoteHistory(ledger), dismissed: today });
    const { line, total, count = 0, place = "", category = "" } = toast;
    showToast(
      t(`${groupId ? "groupImportLines" : "importLines"}.${line}`, {
        total,
        count,
        place,
        category,
      }),
      "success",
      undefined,
      IMPORT_JOKE_MS,
    );
  }, [toast, ledger, groupId, today, t, showToast]);

  if (!note || dismissed === today) return null;
  const { place = "", category = "", count = 0, amountCents = 0 } = note.fact;
  return (
    <section className="dashboard-card home-note" aria-label={t("title")}>
      <span className="home-note-icon" aria-hidden="true">
        <Sprout size={17} strokeWidth={2} />
      </span>
      <p className="min-w-0 flex-1 text-body font-medium text-ink">
        {t(`${groupId ? "groupLines" : "lines"}.${note.line}`, {
          place,
          category,
          count,
          amount: fmt.money(amountCents),
        })}
      </p>
      <button
        type="button"
        aria-label={t("dismiss")}
        onClick={() => {
          setDismissed(today);
          persistNoteHistory(ledger, { ...readNoteHistory(ledger), dismissed: today });
        }}
        className="home-note-dismiss"
      >
        <X size={16} strokeWidth={2} />
      </button>
    </section>
  );
}
