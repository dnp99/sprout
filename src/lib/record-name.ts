/** Display form of a record's name: first letter capitalized, rest untouched.
 * Display-only — the stored merchant keeps exactly what the user typed, so
 * search, rules and exports are unaffected, and inner casing ("costco GAS")
 * is kept. Locale-aware for accented first letters; scripts without case
 * (e.g. Chinese) and leading digits pass through unchanged. */
export function recordName(name: string, locale?: string): string {
  const first = name.codePointAt(0);
  if (first === undefined) return name;
  const char = String.fromCodePoint(first);
  return char.toLocaleUpperCase(locale) + name.slice(char.length);
}
