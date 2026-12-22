import { NextResponse } from "next/server";
import { googleConfig } from "@/lib/auth/google";
import { beginGoogleFlow } from "@/lib/auth/google-flow";
export const dynamic = "force-dynamic";

const bareHost = (host: string) => host.toLowerCase().replace(/^www\./, "");

export async function GET(request: Request) {
  const config = googleConfig();
  if (!config)
    return Response.json({ error: "Google sign-in is not configured." }, { status: 503 });
  // Google always returns to the configured origin. The flow cookie belongs to
  // the host that set it, so sign-in begun on another address (the vercel.app
  // one) could never finish: move there first. www and the bare domain count as
  // one, because whichever isn't canonical already redirects and could loop.
  const host = request.headers.get("host") ?? new URL(request.url).host;
  const elsewhere = bareHost(host) !== bareHost(new URL(config.origin).host);
  const response = NextResponse.redirect(
    elsewhere ? `${config.origin}/api/auth/google/start` : await beginGoogleFlow(config),
  );
  response.headers.set("Cache-Control", "no-store");
  return response;
}
