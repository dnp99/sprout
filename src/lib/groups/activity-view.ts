type Named = { name?: unknown; merchant?: unknown; pattern?: unknown };
type Detail = {
  reason?: unknown;
  before?: (Named & Record<string, unknown>) | null;
  after?: (Named & Record<string, unknown>) | null;
};

export interface ActivityEventRow {
  id: string;
  actorId: string | null;
  action: string;
  entityId: string | null;
  detail: unknown;
  createdAt: Date;
}

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const nameOf = (value?: Named | null) =>
  text(value?.merchant) || text(value?.name) || text(value?.pattern);

/** What members see of an audit row: the action and who or what it was about,
 * where the row recorded it. Older rows may name nothing. The raw before/after
 * detail stays on the server. */
export function activityView(
  event: ActivityEventRow,
  members: { id: string; name: string }[],
): {
  id: string;
  actorId: string | null;
  action: string;
  subject: string;
  reason: string;
  createdAt: string;
} {
  const detail: Detail =
    event.detail && typeof event.detail === "object" && !Array.isArray(event.detail)
      ? (event.detail as Detail)
      : {};
  const member = (id: unknown) => members.find((m) => m.id === id)?.name ?? "";
  let { action } = event;
  let subject = "";
  if (action === "removed" || action === "ownershipTransferred") subject = member(event.entityId);
  else if (action === "settingsChanged") {
    const { before, after } = detail;
    // One operation saves both the name and archiving; name the one that changed.
    if (before && after && before.archived !== after.archived)
      action = after.archived ? "archived" : "reopened";
    else if (before && after && text(before.name) !== text(after.name)) {
      action = "renamed";
      subject = `${text(before.name)} → ${text(after.name)}`;
    }
  } else if (action === "repaymentAdded" || action === "repaymentReversed") {
    const row = detail.after ?? detail.before;
    const from = member(row?.senderId),
      to = member(row?.recipientId);
    if (from && to) subject = `${from} → ${to}`;
  } else if (!Array.isArray(detail.after) && !Array.isArray(detail.before))
    subject = nameOf(detail.after) || nameOf(detail.before);
  return {
    id: event.id,
    actorId: event.actorId,
    action,
    subject,
    reason: text(detail.reason),
    createdAt: event.createdAt.toISOString(),
  };
}
