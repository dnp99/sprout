import { abandonMobileHistoryLayers } from "@/lib/pwa/mobile-history";

/** Open the Accounts page from anywhere, including a group. */
export function openAccounts(push: (href: string, options: { scroll: boolean }) => void) {
  abandonMobileHistoryLayers();
  push("/accounts", { scroll: false });
}
