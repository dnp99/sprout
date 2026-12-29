import type { NavIconId } from "@/components/shared/nav-icons";
import type { WebView } from "@/lib/types";

/** Personal's desktop pages, in rail order. The rail and ⌘K search read this list.
 * Labels come from the `nav` namespace. */
export const PERSONAL_PAGES: { view: WebView; icon: NavIconId; labelKey: string }[] = [
  { view: "overview", icon: "overview", labelKey: "overview" },
  { view: "transactions", icon: "transactions", labelKey: "transactions" },
  { view: "accounts", icon: "accounts", labelKey: "accounts" },
  { view: "categories", icon: "budget", labelKey: "budget" },
  { view: "trends", icon: "trends", labelKey: "trends" },
  { view: "goals", icon: "goals", labelKey: "goals" },
  { view: "import", icon: "import", labelKey: "import" },
  { view: "settings", icon: "settings", labelKey: "settings" },
];
