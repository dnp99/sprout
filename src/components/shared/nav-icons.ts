import {
  ArrowRightLeft,
  FileUp,
  Home,
  LayoutGrid,
  Settings as SettingsIcon,
  Target,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";

/**
 * One source of truth for primary-navigation glyphs so the desktop sidebar and
 * the mobile tab bar never drift apart. Keyed by canonical destination; the
 * desktop `categories` view and the mobile `budget` tab share the `budget` glyph.
 */
export const NAV_ICON = {
  overview: Home,
  transactions: ArrowRightLeft,
  budget: LayoutGrid,
  trends: TrendingUp,
  goals: Target,
  import: FileUp,
  settings: SettingsIcon,
} as const satisfies Record<string, LucideIcon>;
