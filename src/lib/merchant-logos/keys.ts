import { merchantKey } from "@/lib/import/normalize";

/** Every name to look a logo up by, best first. People add notes to a store's name,
 *  "Indigo (birthday)" or "Corner Bakery - cake", and it is still that store. */
export function logoKeys(merchant: string): string[] {
  const plain = merchant.replace(/\([^)]*\)?/g, " ");
  const names = [merchant, plain, plain.split(/\s[-–—]\s/)[0]];
  return [...new Set(names.map(merchantKey))].filter((key) => key.length > 1);
}
