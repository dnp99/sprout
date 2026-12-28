const KEY = "sprout-balances";

/** A device preference, like appearance: hides bank balances from people nearby. They
 *  are shown unless hidden, and when storage is blocked. */
export function readBalancesHidden(): boolean {
  try {
    return localStorage.getItem(KEY) === "hidden";
  } catch {
    return false;
  }
}
export function persistBalancesHidden(hidden: boolean) {
  try {
    if (hidden) localStorage.setItem(KEY, "hidden");
    else localStorage.removeItem(KEY);
  } catch {}
}
