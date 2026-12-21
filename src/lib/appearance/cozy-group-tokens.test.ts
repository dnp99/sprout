import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

/** Group colours are named tokens mapped onto the shared roles. These values
 *  are the literals the Group rules used before, so the render must not move. */
const css = readFileSync("src/app/cozy-palette.css", "utf8");
function block(selector: string) {
  const start = css.indexOf(`${selector} {`);
  expect(start, selector).toBeGreaterThanOrEqual(0);
  const body = css.slice(start + selector.length + 2, css.indexOf("}", start));
  return Object.fromEntries(
    [...body.matchAll(/(--[\w-]+):\s*([^;\n]+)/g)].map((m) => [m[1], m[2].trim()]),
  );
}
const light = block(':root[data-visual-theme="cozy"]');
const dark = block(':root.dark[data-visual-theme="cozy"]');
const shared = block(':root[data-visual-theme="cozy"] [data-ledger-context="group"]');

it("defines the Group palette as literals in both modes", () => {
  expect(light).toMatchObject({
    "--group-sidebar": "#e8b48c",
    "--group-fg": "#704315",
    "--group-muted": "#91633e",
    "--group-primary": "#e8b48c",
    "--group-primary-ink": "#925721",
    "--group-primary-soft": "#f3dac7",
    "--group-add-fg": "#704315",
    "--group-muted-bg": "#f5dfbd",
    "--group-rail-ink": "#704315",
    "--group-rail-soft": "#f3dac7",
  });
  expect(light["--group-card"]).toBeUndefined();
  expect(dark).toMatchObject({
    "--group-sidebar": "#474640",
    "--group-card": "#474640",
    "--group-fg": "#f3ecde",
    "--group-muted": "#d0cbbf",
    "--group-primary": "#efcc97",
    "--group-primary-ink": "#efcc97",
    "--group-primary-soft": "#70634c",
    "--group-add-fg": "#33312d",
    "--group-muted-bg": "#57564f",
    "--group-rail-ink": "#f3ecde",
    "--group-rail-soft": "#70634c",
  });
});

it("maps shared Group roles from tokens rather than repeated hex", () => {
  expect(shared).toMatchObject({
    "--fg": "var(--group-fg)",
    "--primary": "var(--group-primary)",
    "--primary-ink": "var(--group-primary-ink)",
    "--primary-soft": "var(--group-primary-soft)",
    "--add-fg": "var(--group-add-fg)",
    "--muted-bg": "var(--group-muted-bg)",
  });
  const groupRules = css.split(/\n(?=:root)/).filter((rule) => rule.includes('"group"]'));
  for (const rule of groupRules) expect(rule).not.toMatch(/#[0-9a-f]{3,6}\b/i);
});
