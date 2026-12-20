import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { verifyPassword } from "./password";
import { limitPasswordCheck, reauthAccount } from "./passwordAttempts";

/** Re-authenticate a signed-in user by their current password, before a
 *  sensitive action (change password, delete account). Fetches the hash by id
 *  (getSessionUser deliberately doesn't expose it). Failures are generic so they
 *  never reveal whether an account or password field exists. Repeated failures
 *  are limited: a borrowed session must not become a way to guess the password. */
export type ReauthResult =
  | { ok: true }
  | { ok: false; reason: "no_password" | "wrong_password" }
  | { ok: false; reason: "too_many"; retryAfterSeconds: number };

export async function verifyUserPassword(
  userId: string,
  password: string,
  ip: string,
): Promise<ReauthResult> {
  if (!password) return { ok: false, reason: "wrong_password" };
  const outcome = await limitPasswordCheck(reauthAccount(userId), ip, async () => {
    const [row] = await getDb()
      .select({ passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    // No hash (Google-only/legacy accounts) can't be re-authed by password.
    if (!row?.passwordHash) return "skipped";
    return (await verifyPassword(password, row.passwordHash)) ? "matched" : "wrong";
  });
  if ("retryAfterSeconds" in outcome) return { ok: false, reason: "too_many", ...outcome };
  if (outcome.result === "matched") return { ok: true };
  return { ok: false, reason: outcome.result === "skipped" ? "no_password" : "wrong_password" };
}
