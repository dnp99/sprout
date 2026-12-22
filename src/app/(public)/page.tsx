import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Landing } from "@/components/landing/Landing";
import { getSessionUser } from "@/lib/auth/currentUser";

export const metadata: Metadata = {
  title: "Sprout: a budget for you and your household",
  description:
    "Type, say, photograph or import what you spend and see what’s left. Keep a personal budget, or share one with your household and settle up. Free, with no bank login.",
};

/** `/` — public marketing landing for signed-out visitors. Signed-in users are
 *  forwarded straight to their dashboard (server-side, so there's no flash of
 *  the landing page before the redirect). */
export default async function Page() {
  const user = await getSessionUser();
  if (user) redirect("/home");
  return <Landing />;
}
