import { categorizeMerchants } from "./ai-categorize";
import { merchantKey } from "./normalize";

/** Ask AI about each distinct merchant once, whatever its spelling variants.
 *  Answers are keyed by `merchantKey`; a merchant it could not place is absent. */
export async function aiMerchantCategories(
  merchants: Iterable<string>,
  idByName: ReadonlyMap<string, string>,
): Promise<Map<string, string>> {
  const displayByKey = new Map<string, string>();
  for (const merchant of merchants) {
    const key = merchantKey(merchant);
    if (key && !displayByKey.has(key)) displayByKey.set(key, merchant);
  }
  const answers = new Map<string, string>();
  if (displayByKey.size === 0) return answers;
  const nameByDisplay = await categorizeMerchants([...displayByKey.values()], [...idByName.keys()]);
  for (const [key, display] of displayByKey) {
    const categoryId = idByName.get(nameByDisplay.get(display) ?? "");
    if (categoryId) answers.set(key, categoryId);
  }
  return answers;
}
