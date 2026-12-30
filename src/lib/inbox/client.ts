import type { AppLocale } from "@/lib/locale";
import type { InboxItem, InboxUpdate } from "./dto";

const PATH = "/api/notifications/inbox";

export async function fetchInbox(locale: AppLocale): Promise<InboxItem[]> {
  const response = await fetch(`${PATH}?locale=${locale}`);
  if (!response.ok) throw new Error(`Inbox request failed (${response.status})`);
  return (await response.json()).items;
}

export async function updateInboxReq(update: InboxUpdate): Promise<void> {
  const response = await fetch(PATH, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(update),
  });
  if (!response.ok) throw new Error(`Inbox update failed (${response.status})`);
}
