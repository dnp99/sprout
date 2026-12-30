import { readSessionToken } from "@/lib/auth/cookies";
import { badRequest, ok, sameOrigin, serverError, unauthorized } from "@/lib/http";
import { readInbox, updateInbox } from "@/lib/inbox/repository";
import { parseInboxUpdate } from "@/lib/inbox/validation";
import { DEFAULT_LOCALE, isAppLocale } from "@/lib/locale";
import { notificationSession } from "@/lib/notifications/repository";

/** What the bell shows, in `?locale=`. */
export async function GET(request: Request) {
  try {
    const session = await notificationSession(await readSessionToken());
    if (!session) return unauthorized();
    const locale = new URL(request.url).searchParams.get("locale");
    return ok({
      items: await readInbox(session.userId, isAppLocale(locale) ? locale : DEFAULT_LOCALE),
    });
  } catch {
    return serverError("Unable to load notifications.");
  }
}

/** Mark what the person was shown as read, or clear it. */
export async function POST(request: Request) {
  try {
    const session = await notificationSession(await readSessionToken());
    if (!session) return unauthorized();
    if (!sameOrigin(request)) return unauthorized("Invalid origin.");
    const update = parseInboxUpdate(await request.json().catch(() => null));
    if (!update) return badRequest("Invalid request.");
    await updateInbox(session.userId, update);
    return ok({ ok: true });
  } catch {
    return serverError("Unable to save notifications.");
  }
}
