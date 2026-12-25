import { emptyHistory, type NoteHistory } from "./history";

const ENABLED_KEY = "sprout-home-notes";
const historyKey = (userId: string) => `sprout-home-notes:${userId}`;

/** Device preferences, like appearance. Blocked storage leaves notes on. */
export function readHomeNotes(): boolean {
  try {
    return localStorage.getItem(ENABLED_KEY) !== "off";
  } catch {
    return true;
  }
}
export function persistHomeNotes(enabled: boolean) {
  try {
    if (enabled) localStorage.removeItem(ENABLED_KEY);
    else localStorage.setItem(ENABLED_KEY, "off");
  } catch {}
}

/** Kept per account, so two people sharing a device don't share a history. */
export function readNoteHistory(userId: string): NoteHistory {
  try {
    const value = JSON.parse(localStorage.getItem(historyKey(userId)) ?? "null");
    if (![value?.visits, value?.shown, value?.once].every(Array.isArray)) return emptyHistory();
    return value;
  } catch {
    return emptyHistory();
  }
}
export function persistNoteHistory(userId: string, history: NoteHistory) {
  try {
    localStorage.setItem(historyKey(userId), JSON.stringify(history));
  } catch {}
}
