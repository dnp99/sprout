const NAVIGATION_KEYS = ["ArrowDown", "ArrowUp", "Home", "End"];

/** Roving focus shared by every `role="menu"` popup, so arrow, Home and End keys
 * behave the same in the account and ledger menus. Other keys stay untouched. */
export function moveMenuFocus(
  event: { key: string; preventDefault: () => void },
  menu: HTMLElement | null,
) {
  if (!menu || !NAVIGATION_KEYS.includes(event.key)) return;
  const items = [...menu.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled)')];
  if (!items.length) return;
  const index = items.indexOf(document.activeElement as HTMLElement);
  const next =
    event.key === "Home"
      ? 0
      : event.key === "End"
        ? items.length - 1
        : (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
  event.preventDefault();
  items[next]?.focus();
}
