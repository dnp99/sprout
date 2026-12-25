"use client";
import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useShallow } from "zustand/react/shallow";
import { Sprout, X } from "lucide-react";
import { useStore } from "@/state/store";
import { useFormatters } from "@/i18n/useFormatters";
import { noteFacts, type NoteInput } from "@/lib/home-notes/facts";
import { groupNoteFacts } from "@/lib/home-notes/group-facts";
import { chooseNote, recordNote } from "@/lib/home-notes/history";
import { persistNoteHistory, readNoteHistory } from "@/lib/home-notes/storage";

type NoteSource = Omit<NoteInput, "visits"> & { loading: boolean };

/** Personal Home's note, from the signed-in person's own records. */
export function HomeNote({ today }: { today: string }) {
  const source = useStore(
    useShallow((s) => ({
      budgetCents: s.summary.budgetCents,
      transactions: s.transactions,
      loading: s.transactionsLoading,
      categories: s.categories,
    })),
  );
  return <DailyNote {...source} today={today} />;
}

/** One friendly line about recorded history, at most once a day per ledger.
 * Everything is worked out on this device, and nothing about the spending is sent
 * anywhere. With a `groupId` it uses the group's own jokes and history. */
export function DailyNote({
  groupId,
  loading,
  transactions,
  categories,
  budgetCents,
  today,
}: NoteSource & { groupId?: string }) {
  const { enabled, userId } = useStore(
    useShallow((s) => ({ enabled: s.homeNotes, userId: s.user?.id })),
  );
  const t = useTranslations("homeNotes");
  const fmt = useFormatters();
  const [dismissed, setDismissed] = useState("");
  const ready = enabled && !!userId && !loading;
  const ledger = groupId ? `${userId}:${groupId}` : `${userId}`;
  const note = useMemo(() => {
    if (!ready) return null;
    const history = readNoteHistory(ledger);
    const facts = (groupId ? groupNoteFacts : noteFacts)({
      transactions,
      categories,
      budgetCents,
      today,
      visits: history.visits,
    });
    return chooseNote(facts, history, today, ledger);
  }, [ready, ledger, groupId, transactions, categories, budgetCents, today]);
  useEffect(() => {
    if (ready) persistNoteHistory(ledger, recordNote(readNoteHistory(ledger), today, note));
  }, [ready, ledger, today, note]);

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
