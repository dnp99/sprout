/** "See all" on Home opens Trends at its Frequent spots card. The two pages
 * never share a render, so the request waits here for the card to appear. */
const EXPIRES_MS = 10_000;
let requestedAt = 0;

export function requestSpotsReveal() {
  requestedAt = Date.now();
}

/** True once per request; an old one never scrolls a later visit to Trends. */
export function takeSpotsReveal(): boolean {
  const fresh = Date.now() - requestedAt < EXPIRES_MS;
  requestedAt = 0;
  return fresh;
}
