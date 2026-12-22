/** Normalize a merchant string into a stable match key so small formatting
 *  differences (case, spacing, trailing store numbers/dates) collapse to one
 *  cached rule / one "similar" group. Pure — no DB access, safe to import in
 *  client components. Unit-tested via normalize.test.ts. */
export function normalizeMerchant(merchant: string): string {
  return merchant
    .normalize("NFKC")
    .toUpperCase()
    .replace(/[^\p{L}\p{N} ]+/gu, " ") // retain Chinese/accented names; punctuation splits tokens
    .replace(/(?:^|(?<=[^\p{L}\p{N}]))[A-Z0-9]*\d[A-Z0-9]*(?=$|[^\p{L}\p{N}])/gu, " ") // drop ASCII store/ref tokens without erasing adjacent Chinese
    .replace(/\s+/g, " ")
    .trim();
}

/** The one answer to "is this the same merchant?", used by rules, category
 *  learning, autofill, quick picks and Frequent spots. On top of
 *  normalizeMerchant it ignores spaces and Latin accents, so "Farm Boy",
 *  "farmboy" and "FarmBoy #12" match. Only for comparing: saved names and rule
 *  patterns keep their spelling, and a pattern gives the same key as the name it
 *  came from. Empty when nothing but numbers or symbols is left. */
export function merchantKey(merchant: string): string {
  return normalizeMerchant(merchant)
    .normalize("NFD")
    .replace(/(\p{Script=Latin})\p{M}+/gu, "$1")
    .normalize("NFC")
    .replace(/ /g, "");
}

/** merchantKey for grouping lists, where a name such as "1234" still has to
 *  count as a place of its own instead of joining every other keyless name. */
export function merchantGroupKey(merchant: string): string {
  return merchantKey(merchant) || merchant.normalize("NFKC").toLowerCase().replace(/\s+/g, "");
}
