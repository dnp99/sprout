import { showSettingsSection } from "@/components/settings/SettingsWorkspace";
import { abandonMobileHistoryLayers } from "@/lib/pwa/mobile-history";

/** Open the Banks card from anywhere. Assigning `location.hash` instead would fire
 *  `popstate`, and route sync would answer it by returning to the current page. */
export function openBanks(push: (href: string, options: { scroll: boolean }) => void) {
  abandonMobileHistoryLayers();
  // Settings, once open, does not hear about hash changes made by the router.
  if (window.location.pathname === "/settings") showSettingsSection("connected-apps");
  else push("/settings#settings-connected-apps", { scroll: false });
}
