import { VISUAL_THEMES, type ThemePref, type VisualTheme } from "@/lib/appearance";
import { APP_LOCALES, type LocalePref } from "@/lib/locale";

/** How a category, income source, goal or business is drawn. The stored emoji is the same
 *  either way, so switching back loses nothing. */
export const CATEGORY_ICONS = ["emoji", "line"] as const;
export type CategoryIcons = (typeof CATEGORY_ICONS)[number];

/** What a transaction row opens with. */
export const TRANSACTION_ICONS = ["store", "category"] as const;
export type TransactionIcon = (typeof TRANSACTION_ICONS)[number];

export const COLOR_MODES = ["system", "light", "dark"] as const satisfies readonly ThemePref[];

const LANGUAGES = ["system", ...APP_LOCALES] as const satisfies readonly LocalePref[];

/** Appearance choices saved with the account, so every device looks the same. Null means
 *  never chosen: icons use their default, and a theme or language stays whatever the device has. */
export interface Preferences {
  visualTheme?: VisualTheme | null;
  colorMode?: ThemePref | null;
  categoryIcons?: CategoryIcons | null;
  transactionIcon?: TransactionIcon | null;
  language?: LocalePref | null;
}

const CHOICES = {
  visualTheme: VISUAL_THEMES,
  colorMode: COLOR_MODES,
  categoryIcons: CATEGORY_ICONS,
  transactionIcon: TRANSACTION_ICONS,
  language: LANGUAGES,
} as const;
export const PREFERENCE_KEYS = Object.keys(CHOICES) as (keyof Preferences)[];

export const isPreference = (key: keyof Preferences, value: unknown) =>
  (CHOICES[key] as readonly unknown[]).includes(value);

/** The preferences of a stored row. A value this version doesn't know counts as none. */
export const toPreferences = (row: Record<keyof Preferences, string | null>): Preferences =>
  Object.fromEntries(
    PREFERENCE_KEYS.map((key) => [key, isPreference(key, row[key]) ? row[key] : null]),
  );

/** Desktop rows have a category column, so they open with the store; phone rows have none
 *  and open with the category. A choice applies to both. */
export const resolveTransactionIcon = (
  choice: TransactionIcon | null | undefined,
  desktop: boolean,
): TransactionIcon => choice ?? (desktop ? "store" : "category");
