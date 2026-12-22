import type { FlowStep } from "@/lib/types";

/** Where "create an account" links point, so visitors land on the sign-up form
 *  instead of "Log in". */
export const SIGNUP_HREF = "/login?mode=signup";

/** Which form a signed-out visitor sees first. Only `/login` honours the query:
 *  other routes are about to redirect there and must not carry it along. */
export function initialAuthStep(pathname: string, search: string): FlowStep {
  return pathname === "/login" && new URLSearchParams(search).get("mode") === "signup"
    ? "signup"
    : "login";
}
