import type { Config } from "tailwindcss";

/**
 * Sprout design tokens — the shadcn-hybrid system from the "Overview Revised"
 * claude.ai/design handoff. Every color resolves to a CSS variable defined in
 * `src/app/globals.css` (`:root` = light, `.dark` = dark), so the whole app
 * themes by toggling the `.dark` class. Use the semantic classes below; never
 * hard-code hex in components (the sole exception is a category's own dynamic
 * accent color, passed through `style`).
 */
const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Surfaces
        bg: "var(--bg)", // app canvas
        card: "var(--card)", // card surface
        sidebar: "var(--sidebar)", // left nav rail
        header: "var(--header-bg)", // translucent sticky header
        surface: "var(--surface)", // rare dark surface
        track: "var(--muted-bg)", // muted fills / progress track
        // Borders
        edge: "var(--border)", // hairline borders
        "soft-border": "var(--soft-border)", // primary-tinted borders
        // Ink
        ink: "var(--fg)", // primary text
        muted: "var(--muted)", // secondary text
        subtle: "var(--subtle)", // tertiary / hints
        // Brand
        primary: "var(--primary)", // context accent; terracotta outside authenticated ledgers
        "primary-dark": "var(--primary-dark)",
        "primary-soft": "var(--primary-soft)", // primary tint
        onprimary: "var(--add-fg)", // text/icon on primary surfaces
        cta: "var(--cta, var(--primary))",
        "cta-hover": "var(--cta-hover, var(--primary-dark))",
        oncta: "var(--oncta, var(--add-fg))",
        // Semantic
        green: "var(--pos)", // income / positive
        warning: "var(--warning)", // approaching a budget limit
        danger: "var(--danger)", // over a budget limit / destructive status
        // Category accents (static — category rows also pass their own via `style`)
        clay: "#c98a5a",
        gold: "#e7a34a",
        peach: "#f2c8a8",
        "peach-soft": "#f2ddc8",
      },
      // Cozy uses a pale primary fill with darker ink and outlines so links,
      // focus borders and buttons stay legible on cream surfaces.
      textColor: { primary: "var(--primary-ink)" },
      borderColor: {
        primary: "var(--primary-outline)",
        control: "var(--control-border, var(--muted))", // empty checkbox / input edge
      },
      // Focus indicators follow the outline ink, never a pale primary fill.
      outlineColor: { primary: "var(--focus-ring, var(--primary-outline))" },
      ringColor: { primary: "var(--focus-ring, var(--primary-outline))" },
      fontFamily: {
        // Geist across the whole app (display + body), per the design.
        display: ["var(--font-geist)", "system-ui", "sans-serif"],
        sans: ["var(--font-geist)", "system-ui", "sans-serif"],
      },
      borderRadius: {
        card: "var(--card-radius)", // 14px Vibrant / 24px Cozy
        tile: "12px",
        pill: "10px",
        window: "16px", // outer app window
      },
      maxWidth: {
        app: "440px",
      },
      keyframes: {
        // A text-cursor blink for the caret-less amount entry (see AddForm).
        "caret-blink": {
          "0%, 49%": { opacity: "1" },
          "50%, 100%": { opacity: "0" },
        },
      },
      animation: {
        "caret-blink": "caret-blink 1.1s step-end infinite",
      },
    },
  },
  plugins: [],
};

export default config;
