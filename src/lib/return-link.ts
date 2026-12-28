/** A page opened by a link inside Sprout offers Back to the page that had the link. The
 *  mark lives on the history entry, so it survives a reload and the browser's own Back,
 *  and a page opened any other way has none. */
export const RETURNS = "__sproutReturns";

/** Where a link is on its way to. The router writes its own history entry, so the page
 *  adds the mark when it arrives. */
let arriving: string | null = null;
export function expectReturn(href: string) {
  arriving = href;
}

/** Whether the open page has a page to go back to. Safe to call more than once. */
export function readReturn(): boolean {
  const { pathname, hash } = window.location;
  if (arriving === pathname + hash) {
    arriving = null;
    window.history.replaceState({ ...window.history.state, [RETURNS]: true }, "");
  }
  return !!window.history.state?.[RETURNS];
}
