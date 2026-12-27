import { abandonMobileHistoryLayers } from "@/lib/pwa/mobile-history";
import { showSettingsSection } from "./SettingsWorkspace";

/** The address of a Settings page, at one of its sections. `base` is a group's path. */
export const settingsPath = (section: string | null, base = "") =>
  `${base}/settings${section ? `#settings-${section}` : ""}`;

/** Open Personal's Settings page. When it is `showing` already, a link to it would
 *  change nothing, so the page is moved instead. */
export function openPersonalSettings(
  section: string | null,
  showing: boolean,
  push: (href: string, options: { scroll: boolean }) => void,
) {
  if (showing) return showSettingsSection(section);
  abandonMobileHistoryLayers();
  push(settingsPath(section), { scroll: false });
}
