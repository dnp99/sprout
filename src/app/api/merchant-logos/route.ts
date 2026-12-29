import { getSessionUser } from "@/lib/auth/currentUser";
import { badRequest, ok, serverError, unauthorized } from "@/lib/http";
import { findLogos } from "@/lib/merchant-logos/repository";
import { parseLogoNames } from "@/lib/merchant-logos/validation";

/** Which of these stores have a logo. A POST, so the names stay out of addresses and logs. */
export async function POST(request: Request) {
  try {
    if (!(await getSessionUser())) return unauthorized();
    const names = parseLogoNames(await request.json().catch(() => null));
    return names ? ok({ logos: await findLogos(names) }) : badRequest("Expected a list of names.");
  } catch (error) {
    // By name only: a database error quotes the values of its query.
    console.error("POST /api/merchant-logos failed:", error instanceof Error ? error.name : "");
    return serverError();
  }
}
