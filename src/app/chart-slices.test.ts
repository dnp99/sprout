import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const css = (file: string) => readFileSync(`src/app/${file}`, "utf8");

/** The slice colours one palette block sets, in order. */
function slices(file: string, selector: string) {
  const start = css(file).indexOf(`${selector} {`);
  expect(start, selector).toBeGreaterThan(-1);
  const block = css(file).slice(start, css(file).indexOf("}", start));
  return [...block.matchAll(/--chart-slice-([1-6]): (#[0-9a-f]{6});/g)].map((m) => m[2]);
}

it("gives every appearance its own six slice colours in light and dark", () => {
  const vibrant = ':not(:is([data-visual-theme="cozy"], [data-visual-theme="elegant"]))';
  const sets = [
    slices("elegant-palette.css", ':root[data-visual-theme="elegant"]'),
    slices("elegant-palette.css", ':root.dark[data-visual-theme="elegant"]'),
    slices("cozy-palette.css", ':root[data-visual-theme="cozy"]'),
    slices("cozy-palette.css", ':root.dark[data-visual-theme="cozy"]'),
    slices("mono-palette.css", ':root[data-visual-theme="mono"]'),
    slices("mono-palette.css", ':root.dark[data-visual-theme="mono"]'),
    slices("vibrant-theme.css", `:root${vibrant}`),
    slices("vibrant-theme.css", `:root.dark${vibrant}`),
  ];
  for (const set of sets) expect(new Set(set).size).toBe(6);
  expect(new Set(sets.map((set) => set.join())).size).toBe(sets.length);
});
