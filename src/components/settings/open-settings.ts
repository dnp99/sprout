import { abandonMobileHistoryLayers } from "@/lib/pwa/mobile-history";
import { expectReturn } from "@/lib/return-link";
import { showSettingsSection } from "./SettingsWorkspace";

/** The address of a Settings page, at one of its sections. `base` is a group's path. */
export const settingsPath = (section: string | null, base = "") =>
  `${base}/settings${section ? `#settings-${section}` : ""}`;

type Push = (href: string, options: { scroll: boolean }) => void;

/** Leave for a Settings page. One opened at a section offers Back to the page left. */
export function goToSettings(section: string | null, push: Push, base?: string) {
  const href = settingsPath(section, base);
  if (section) expectReturn(href);
  push(href, { scroll: false });
}

/** Open Personal's Settings page. When it is `showing` already, a link to it would
 *  change nothing, so the page is moved instead. */
export function openPersonalSettings(section: string | null, showing: boolean, push: Push) {
  if (showing) return showSettingsSection(section);
  abandonMobileHistoryLayers();
  goToSettings(section, push);
}
