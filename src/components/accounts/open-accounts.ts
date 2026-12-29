import { abandonMobileHistoryLayers } from "@/lib/pwa/mobile-history";
import { expectReturn } from "@/lib/return-link";

/** Open the Accounts page from anywhere, including a group. It offers Back to there. */
export function openAccounts(push: (href: string, options: { scroll: boolean }) => void) {
  abandonMobileHistoryLayers();
  expectReturn("/accounts");
  push("/accounts", { scroll: false });
}
