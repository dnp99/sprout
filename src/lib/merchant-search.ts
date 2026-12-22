/** Shorter queries would match by accident across words ("mb" in "Farm Boy"). */
const MIN_COMPACT_LENGTH = 3;

/** Unlike merchantKey this keeps digits: someone typing "farm boy 12" may be
 * after that store. */
function compact(text: string): string {
  return text
    .normalize("NFD")
    .replace(/(\p{Script=Latin})\p{M}+/gu, "$1")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "");
}

/** Transaction search on a merchant name in both ledgers. Finds the text as
 * typed, or ignoring spaces, punctuation and accents, so "farmboy" finds
 * "Farm Boy" and the other way round. */
export function merchantSearch(query: string): (merchant: string) => boolean {
  const plain = query.trim().toLowerCase();
  const loose = compact(query);
  return (merchant) =>
    merchant.toLowerCase().includes(plain) ||
    (loose.length >= MIN_COMPACT_LENGTH && compact(merchant).includes(loose));
}
