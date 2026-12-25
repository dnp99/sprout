"use client";
import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useShallow } from "zustand/react/shallow";
import { Sprout, X } from "lucide-react";
import { useStore } from "@/state/store";
import { useFormatters } from "@/i18n/useFormatters";
import { noteFacts } from "@/lib/home-notes/facts";
import { chooseNote, recordNote } from "@/lib/home-notes/history";
import { persistNoteHistory, readNoteHistory } from "@/lib/home-notes/storage";

/** One friendly line about recorded history, at most once a day. Everything is
 * worked out on this device, and nothing about the spending is sent anywhere. */
export function HomeNote({ today }: { today: string }) {
  const s = useStore(
    useShallow((s) => ({
      enabled: s.homeNotes,
      userId: s.user?.id,
      budgetCents: s.summary.budgetCents,
      transactions: s.transactions,
      loading: s.transactionsLoading,
      categories: s.categories,
    })),
  );
  const t = useTranslations("homeNotes");
  const fmt = useFormatters();
  const [dismissed, setDismissed] = useState("");
  const ready = s.enabled && !!s.userId && !s.loading;
  const note = useMemo(() => {
    if (!ready) return null;
    const history = readNoteHistory(s.userId);
    const facts = noteFacts({
      transactions: s.transactions,
      categories: s.categories,
      budgetCents: s.budgetCents,
      today,
      visits: history.visits,
    });
    return chooseNote(facts, history, today, s.userId);
  }, [ready, s.userId, s.transactions, s.categories, s.budgetCents, today]);
  useEffect(() => {
    if (ready) persistNoteHistory(s.userId, recordNote(readNoteHistory(s.userId), today, note));
  }, [ready, s.userId, today, note]);

  if (!note || dismissed === today) return null;
  const { place = "", category = "", count = 0, amountCents = 0 } = note.fact;
  return (
    <section className="dashboard-card home-note" aria-label={t("title")}>
      <span className="home-note-icon" aria-hidden="true">
        <Sprout size={17} strokeWidth={2} />
      </span>
      <p className="min-w-0 flex-1 text-body font-medium text-ink">
        {t(`lines.${note.line}`, { place, category, count, amount: fmt.money(amountCents) })}
      </p>
      <button
        type="button"
        aria-label={t("dismiss")}
        onClick={() => {
          setDismissed(today);
          persistNoteHistory(s.userId, { ...readNoteHistory(s.userId), dismissed: today });
        }}
        className="home-note-dismiss"
      >
        <X size={16} strokeWidth={2} />
      </button>
    </section>
  );
}
