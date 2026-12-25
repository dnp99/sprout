import { daysBetween, type NoteFact, type NoteKind } from "./facts";

/** What this device remembers about Home notes. It holds dates and line names
 * only, never a place, category or amount. */
export interface NoteHistory {
  visits: string[];
  shown: { date: string; kind: NoteKind; line: string }[];
  once: string[];
  dismissed?: string;
}
export interface ChosenNote {
  fact: NoteFact;
  line: string;
}

const REPEAT_LINE_DAYS = 21;
const REPEAT_KIND_DAYS = 2;
const KEEP_VISITS = 20;

export const emptyHistory = (): NoteHistory => ({ visits: [], shown: [], once: [] });

/** One note a day, the same one all day. Timely news goes first; the rest take
 * turns, so a favourite cafe doesn't come up every morning. Null when nothing is
 * worth saying. The choice depends only on its input, because the phone and desktop
 * layouts are both mounted and must agree. */
export function chooseNote(
  facts: NoteFact[],
  history: NoteHistory,
  today: string,
  seed: string,
): ChosenNote | null {
  if (history.dismissed === today) return null;
  const current = history.shown.find((note) => note.date === today);
  if (current) {
    const fact = facts.find(
      (item) => item.kind === current.kind && item.lines.includes(current.line),
    );
    return fact ? { fact, line: current.line } : null;
  }
  const since = (date: string) => daysBetween(date, today);
  const lastShown = (kind: NoteKind) =>
    history.shown.filter((note) => note.kind === kind).at(-1)?.date ?? "";
  const timely = (kind: NoteKind) => kind === "milestone" || kind === "away";
  const candidates = facts
    .filter((fact) =>
      fact.once
        ? !history.once.includes(fact.once)
        : !lastShown(fact.kind) || since(lastShown(fact.kind)) > REPEAT_KIND_DAYS,
    )
    .map((fact) => ({
      fact,
      lines: fact.lines.filter(
        (line) =>
          !history.shown.some((note) => note.line === line && since(note.date) < REPEAT_LINE_DAYS),
      ),
    }))
    .filter(({ lines }) => lines.length > 0)
    .sort(
      (a, b) =>
        Number(timely(b.fact.kind)) - Number(timely(a.fact.kind)) ||
        lastShown(a.fact.kind).localeCompare(lastShown(b.fact.kind)),
    );
  const next = candidates[0];
  return next
    ? { fact: next.fact, line: next.lines[hash(today + seed) % next.lines.length] }
    : null;
}

export function hash(value: string): number {
  let result = 0;
  for (const char of value) result = (result * 31 + char.codePointAt(0)!) >>> 0;
  return result;
}

/** Adds today's visit and note. Safe to repeat on the same day. */
export function recordNote(
  history: NoteHistory,
  today: string,
  note: ChosenNote | null,
): NoteHistory {
  const recent = history.shown.filter((item) => daysBetween(item.date, today) < REPEAT_LINE_DAYS);
  const first = note && !recent.some((item) => item.date === today);
  return {
    ...history,
    visits: [...new Set([...history.visits, today])].sort().slice(-KEEP_VISITS),
    shown: first ? [...recent, { date: today, kind: note.fact.kind, line: note.line }] : recent,
    once:
      first && note.fact.once && !history.once.includes(note.fact.once)
        ? [...history.once, note.fact.once]
        : history.once,
  };
}
