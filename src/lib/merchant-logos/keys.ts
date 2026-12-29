import { merchantKey } from "@/lib/import/normalize";

/** Every name to look a logo up by, best first. People add notes to a store's name,
 *  "Indigo (birthday)", "Corner Bakery - cake" or "Starbucks lunch", and it is still
 *  that store. */
export function logoKeys(merchant: string): string[] {
  const plain = merchant.replace(/\([^)]*\)?/g, " ");
  const store = plain.split(/\s[-–—]\s/)[0];
  const names = [merchant, plain, store];
  // Only words in lower case are taken for a note: "Apple Tree Daycare" isn't Apple.
  const words = store.trim().split(/\s+/);
  while (words.length > 1 && isLowerCase(words.pop()!)) names.push(words.join(" "));
  return [...new Set(names.map(merchantKey))].filter((key) => key.length > 1);
}

const isLowerCase = (word: string) => word === word.toLowerCase();
