/** Keep cents-style keyboard and keypad entry consistent across independent ledgers. */
export function appendAmountKey(cents: number, key: string): number {
  if (key === "back") return Math.floor(cents / 10);
  if (key === "00") return Math.min(cents * 100, 9_999_999);
  if (!/^[0-9]$/.test(key)) return cents;
  return Math.min(cents * 10 + Number(key), 9_999_999);
}

/** The keys behind an edit the keyboard reported without key events. Pastes are
 * ignored: "42" could mean $42 or 42 cents. A composing keyboard resends the
 * whole word in `data`, so only the digits that are new are returned. */
export function typedAmountKeys({
  inputType = "",
  data,
  before,
  after,
}: {
  inputType?: string;
  data?: string | null;
  before: string;
  after: string;
}): string[] {
  if (inputType.startsWith("deleteContent")) return ["back"];
  if (inputType !== "insertText" && inputType !== "insertCompositionText") return [];
  const digits = (text: string) => text.replace(/[^0-9]/g, "");
  const added = digits(after).length - digits(before).length;
  return added > 0
    ? digits(data ?? "")
        .slice(-added)
        .split("")
    : [];
}
