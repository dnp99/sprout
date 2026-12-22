/** Who becomes owner when the owner leaves: the longest-standing active member
 * with an account. The write and the warning before it must name the same person. */
export function nextOwner<
  T extends { id: string; status: string; userId: string | null; createdAt: Date },
>(members: T[], leavingId: string): T | null {
  return (
    members
      .filter((m) => m.id !== leavingId && m.status === "active" && m.userId)
      .sort(
        (a, b) => a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id),
      )[0] ?? null
  );
}
