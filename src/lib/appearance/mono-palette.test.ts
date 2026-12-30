import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contrastRatio, paletteColors } from "./palette-contrast";

const css = readFileSync("src/app/mono-palette.css", "utf8");
const light = ':root[data-visual-theme="mono"]';
const dark = ':root.dark[data-visual-theme="mono"]';

it("uses only black, white and greys", () => {
  const colors = [...css.matchAll(/#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})\b/g)];
  expect(colors.length).toBeGreaterThan(60);
  for (const [hex, r, g, b] of colors) expect([r, g], hex).toEqual([g, b]);
});

describe.each([
  ["light", [light]],
  ["dark", [light, dark]],
])("Mono in %s mode", (_, selectors) => {
  const color = paletteColors(css, ...selectors);
  const readable = (inks: string[], fills: string[], least = 4.5) => {
    for (const ink of inks)
      for (const fill of fills)
        expect(contrastRatio(color(ink), color(fill)), `${ink} on ${fill}`).toBeGreaterThanOrEqual(
          least,
        );
  };
  it("keeps text readable on every surface", () => {
    readable(
      ["--vibrant-ink", "--vibrant-link", "--secondary-muted"],
      ["--bg", "--card", "--vibrant-secondary", "--selection-fill", "--row-hover"],
    );
    readable(["--vibrant-muted"], ["--bg", "--card", "--row-hover"]);
    readable(["--rail-ink", "--sidebar-muted"], ["--sidebar", "--rail-soft", "--rail-hover"]);
    readable(
      ["--group-rail-ink", "--group-rail-accent", "--group-sidebar-muted"],
      ["--group-sidebar", "--group-rail-soft", "--group-rail-hover"],
    );
    readable(["--vibrant-ink", "--secondary-muted"], ["--group-header"]);
  });
  it("keeps filled buttons readable at rest, hovered and pressed", () => {
    readable(["--add-fg"], ["--vibrant-accent"]);
    readable(["--oncta"], ["--vibrant-accent", "--cta", "--cta-hover", "--cta-active"]);
  });
  it("keeps neighbouring pie slices apart by lightness, the only thing that differs", () => {
    const slices = [1, 2, 3, 4, 5, 6].map((n) => color(`--chart-slice-${n}`));
    slices.forEach((slice, i) =>
      expect(contrastRatio(slice, slices[(i + 1) % 6]), `${i + 1}`).toBeGreaterThanOrEqual(1.8),
    );
  });
});
