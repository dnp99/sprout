/** The first letter of a member's name in a circle. Their name is always beside it. */
export function MemberInitial({ name, large }: { name: string; large?: boolean }) {
  return (
    <span aria-hidden="true" className="group-member-initial" data-large={large || undefined}>
      {[...name.trim()][0]?.toUpperCase()}
    </span>
  );
}
