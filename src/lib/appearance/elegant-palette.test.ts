import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { contrastRatio, paletteColors } from "./palette-contrast";

const color = paletteColors(
  readFileSync("src/app/elegant-palette.css", "utf8"),
  ':root.dark[data-visual-theme="elegant"]',
);
const contrast = (foreground: string, background: string) =>
  contrastRatio(color(foreground), color(background));

it("keeps Elegant dark text readable on neutral, selected and gold surfaces", () => {
  for (const foreground of ["--fg", "--muted", "--primary-ink"]) {
    for (const background of ["--bg", "--card", "--primary-soft", "--panel-lemon"]) {
      expect(
        contrast(foreground, background),
        `${foreground} on ${background}`,
      ).toBeGreaterThanOrEqual(4.5);
    }
  }
  for (const foreground of ["--rail-ink", "--sidebar-muted", "--rail-accent"]) {
    for (const background of ["--sidebar", "--rail-soft", "--rail-hover"]) {
      expect(
        contrast(foreground, background),
        `${foreground} on ${background}`,
      ).toBeGreaterThanOrEqual(4.5);
    }
  }
});
it("keeps action and calendar ink accessible through hover and pressed states", () => {
  for (const background of ["--cta", "--cta-hover", "--cta-active"]) {
    expect(contrast("--oncta", background)).toBeGreaterThanOrEqual(4.5);
  }
  expect(contrast("--add-fg", "--primary")).toBeGreaterThanOrEqual(4.5);
  expect(contrast("--calendar-accent-ink", "--calendar-accent")).toBeGreaterThanOrEqual(4.5);
  for (const background of ["--bg", "--card", "--primary-soft"]) {
    expect(contrast("--rail-accent", background)).toBeGreaterThanOrEqual(3);
  }
});

it("keeps essential field boundaries distinguishable from dark surfaces", () => {
  for (const background of ["--bg", "--card", "--primary-soft", "--rail-soft"]) {
    expect(contrast("--control-border", background)).toBeGreaterThanOrEqual(3);
  }
});
