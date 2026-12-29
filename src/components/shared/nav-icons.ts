import {
  ArrowRightLeft,
  ChartPie,
  FileUp,
  Home,
  Landmark,
  Settings as SettingsIcon,
  Target,
  TrendingUp,
  createLucideIcon,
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
  accounts: Landmark,
  budget: ChartPie,
  trends: TrendingUp,
  goals: Target,
  import: FileUp,
  settings: SettingsIcon,
} as const satisfies Record<string, LucideIcon>;

const solid = { fill: "currentColor", fillRule: "evenodd" };

/** Solid versions for the selected phone tab, drawn on the same outlines so the
 * glyph doesn't shift. Only closed shapes have one: arrows and the trend line have
 * nothing to fill. The house keeps its door as a cut-out. */
export const NAV_ICON_SELECTED: Partial<Record<keyof typeof NAV_ICON, LucideIcon>> = {
  overview: createLucideIcon("house-solid", [
    [
      "path",
      {
        ...solid,
        d: "M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM9 21v-8a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v8z",
        key: "house",
      },
    ],
  ]),
  // The slice and the rest, with the outline's gap between them left clear.
  budget: createLucideIcon("chart-pie-solid", [
    [
      "path",
      {
        ...solid,
        d: "M21 12c.552 0 1.005-.449.95-.998a10 10 0 0 0-8.953-8.951c-.55-.055-.998.398-.998.95v8a1 1 0 0 0 1 1z",
        key: "slice",
      },
    ],
    ["path", { ...solid, d: "M21.21 15.89A10 10 0 1 1 8 2.83v12.06a1 1 0 0 0 1 1z", key: "rest" }],
  ]),
};
