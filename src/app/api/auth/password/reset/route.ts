import { hashPassword } from "@/lib/auth/password";
import { hashResetValue, resetPasswordWithToken } from "@/lib/auth/passwordReset";
import { clearPasswordAttempts } from "@/lib/auth/passwordAttempts";
import { MIN_PASSWORD } from "@/lib/auth/validation";
import { badRequest, ok, serverError } from "@/lib/http";

const INVALID_LINK = "This reset link is invalid or has expired.";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as {
      token?: unknown;
      newPassword?: unknown;
    } | null;
    const token = typeof body?.token === "string" ? body.token : "";
    const newPassword = typeof body?.newPassword === "string" ? body.newPassword : "";
    if (!token || token.length > 256) return badRequest(INVALID_LINK);
    if (newPassword.length < MIN_PASSWORD) {
      return badRequest(`Password must be at least ${MIN_PASSWORD} characters.`);
    }

    const changed = await resetPasswordWithToken(
      hashResetValue(token),
      await hashPassword(newPassword),
    );
    if (!changed) return badRequest(INVALID_LINK);
    // The password is already changed and the link used, so a failure here must
    // not report the reset as failed; the block ends by itself soon after.
    await clearPasswordAttempts(changed).catch((error) =>
      console.error("Clearing password attempts after reset failed:", error),
    );
    return ok({ ok: true });
  } catch (error) {
    console.error("POST /api/auth/password/reset failed:", error);
    return serverError();
  }
}
