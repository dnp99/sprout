/** "Housing / Rent" on one line, or just "Rent" where both don't fit: cutting the end
 * would hide the half that says which category it is. The full path stays in the text for
 * screen readers. No measuring: when the two parts wrap, `wrap-reverse` puts the second
 * on the visible line and the first below it, out of view. */
export function CategoryPath({ label }: { label: string }) {
  const at = label.indexOf(" / ");
  if (at < 0) return <span className="min-w-0 flex-1 truncate">{label}</span>;
  return (
    <span className="flex h-[1lh] min-w-0 flex-1 flex-wrap-reverse content-end overflow-hidden">
      <span className="max-w-full truncate whitespace-pre">{label.slice(0, at + 3)}</span>
      <span className="max-w-full truncate">{label.slice(at + 3)}</span>
    </span>
  );
}
