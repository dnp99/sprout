import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const css = readFileSync("src/app/group-tint.css", "utf8");
const palettes = [...css.matchAll(/(:root[^{]*) \{([^}]+)\}/g)]
  .slice(0, 4)
  .map((m) =>
    Object.fromEntries([...m[2].matchAll(/(--[\w-]+):\s*(#\w+);/g)].map((t) => [t[1], t[2]])),
  );
const [elegant, elegantDark, vibrant, vibrantDark] = palettes;
const luminance = (hex: string) =>
  [1, 3, 5]
    .map((offset) => parseInt(hex.slice(offset, offset + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
function contrast(a: string, b: string) {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}
// Page ink and the Personal rail come from each theme's own palette.
it.each([
  ["Elegant light", elegant, "#2e4236", "#345448"],
  ["Elegant dark", { ...elegant, ...elegantDark }, "#f2f0e8", "#203a30"],
  ["Vibrant light", vibrant, "#252b36", "#1f2a44"],
  ["Vibrant dark", { ...vibrant, ...vibrantDark }, "#f1f4f8", "#151d2b"],
])("keeps %s group rail and header text readable", (_name, palette, ink, personalRail) => {
  for (const text of ["--group-rail-ink", "--group-rail-accent", "--group-sidebar-muted"])
    for (const fill of ["--group-sidebar", "--group-rail-soft", "--group-rail-hover"])
      expect(contrast(palette[text], palette[fill]), `${text} on ${fill}`).toBeGreaterThanOrEqual(
        4.5,
      );
  for (const fill of ["--group-header", "--group-sidebar", "--group-rail-soft"])
    expect(contrast(ink, palette[fill]), `page ink on ${fill}`).toBeGreaterThanOrEqual(4.5);
  // The whole point: a group's rail is visibly lighter than Personal's.
  expect(luminance(palette["--group-sidebar"])).toBeGreaterThan(luminance(personalRail) * 1.4);
});

it("leaves Cozy, cards and actions alone", () => {
  expect(css).not.toMatch(/:root\[data-visual-theme="cozy"\]/);
  expect(css).not.toMatch(/^\s*--(card|primary|fg|pos|danger):/m);
});
