import {
  ChartPie,
  CreditCard,
  FileUp,
  Home,
  Landmark,
  Settings as SettingsIcon,
  Target,
  createLucideIcon,
  type LucideIcon,
} from "lucide-react";

const solid = { fill: "currentColor", fillRule: "evenodd" };

const BARS = [
  { x: "3", y: "13", height: "8" },
  { x: "10", y: "3", height: "18" },
  { x: "17", y: "8", height: "13" },
];
/** Lucide's own column charts are open strokes; these bars have an inside to fill. */
const bars = (name: string, fill: object = {}) =>
  createLucideIcon(
    name,
    BARS.map((bar) => ["rect", { ...bar, ...fill, width: "4", rx: "1", key: bar.x }]),
  );

/**
 * One source of truth for primary-navigation glyphs so both ledgers' desktop
 * sidebars and the mobile tab bar never drift apart. Keyed by canonical
 * destination; the desktop `categories` view and the mobile `budget` tab share the
 * `budget` glyph. Pick closed shapes: each needs a solid twin below.
 */
export const NAV_ICON = {
  overview: Home,
  transactions: CreditCard,
  accounts: Landmark,
  budget: ChartPie,
  trends: bars("chart-bars"),
  goals: Target,
  import: FileUp,
  settings: SettingsIcon,
} as const satisfies Record<string, LucideIcon>;

export type NavIconId = keyof typeof NAV_ICON;

/** Solid versions for the selected page, drawn on the same outlines so the glyph
 * doesn't shift. Inner detail stays as a clear gap; the outline's own stroke covers
 * one unit on each side, so gaps are drawn two units wider than they look. */
const NAV_ICON_SELECTED: Record<NavIconId, LucideIcon> = {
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
  // The stripe is the gap between the two halves.
  transactions: createLucideIcon("credit-card-solid", [
    ["path", { ...solid, d: "M4 5h16a2 2 0 0 1 2 2v1H2V7a2 2 0 0 1 2-2z", key: "top" }],
    ["path", { ...solid, d: "M2 12h20v5a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z", key: "bottom" }],
  ]),
  // The columns are already solid strokes, so only the roof fills.
  accounts: createLucideIcon("landmark-solid", [
    [
      "path",
      {
        ...solid,
        d: "M11.119 2.205a2 2 0 0 1 1.762 0l7.84 3.846A.5.5 0 0 1 20.5 7h-17a.5.5 0 0 1-.22-.949z",
        key: "roof",
      },
    ],
    ["path", { d: "M6 18v-7M10 18v-7M14 18v-7M18 18v-7M3 22h18", key: "columns" }],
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
  trends: bars("chart-bars-solid", solid),
  goals: createLucideIcon("target-solid", [
    [
      "path",
      {
        ...solid,
        d: "M22 12a10 10 0 1 0-20 0 10 10 0 0 0 20 0zM19.5 12a7.5 7.5 0 1 0-15 0 7.5 7.5 0 0 0 15 0z",
        key: "ring",
      },
    ],
    ["circle", { ...solid, cx: "12", cy: "12", r: "3.5", key: "centre" }],
  ]),
  // The arrow is cut out of an unstroked sheet, at its real size; the outline sits on top.
  import: createLucideIcon("file-up-solid", [
    [
      "path",
      {
        ...solid,
        stroke: "none",
        d: "M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2zM12 9.6l4.4 4.4-1.4 1.4-2-2V19h-2v-5.6l-2 2L7.6 14z",
        key: "sheet",
      },
    ],
    [
      "path",
      {
        d: "M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z",
        key: "outline",
      },
    ],
  ]),
  settings: createLucideIcon("settings-solid", [
    [
      "path",
      {
        ...solid,
        d: "M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915zM16 12a4 4 0 1 0-8 0 4 4 0 0 0 8 0z",
        key: "gear",
      },
    ],
  ]),
};

/** The page you're on gets the solid glyph, on phones and desktop alike. */
export const navIcon = (id: NavIconId, selected: boolean): LucideIcon =>
  (selected ? NAV_ICON_SELECTED : NAV_ICON)[id];
