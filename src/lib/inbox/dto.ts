/** One line in the bell, already worded in the person's language. */
export interface InboxItem {
  id: string;
  kind: "announcement" | "group" | "bank";
  title: string;
  body: string;
  /** ISO time. */
  at: string;
  unread: boolean;
  /** The page of Sprout it is about. */
  href: string | null;
}

/** Marks everything up to `through`, the newest item the person was shown, so news that
 *  arrived meanwhile stays unread. */
export interface InboxUpdate {
  type: "read" | "clear";
  through: string;
}
