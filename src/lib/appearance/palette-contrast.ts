/** Reads colours out of a palette's CSS, so tests can check they stay readable. */
export function paletteColors(css: string, ...selectors: string[]) {
  const palette: Record<string, string> = {};
  // Later blocks win, as `.dark` does over the light tokens.
  for (const selector of selectors) {
    const start = css.indexOf(`${selector} {`);
    if (start < 0) throw new Error(`No ${selector} in this palette`);
    const block = css.slice(start, css.indexOf("}", start));
    for (const [, key, value] of block.matchAll(/(--[\w-]+):\s*([^;]+);/g))
      palette[key] = value.trim();
  }
  const resolve = (key: string): string => {
    const alias = /^var\((--[\w-]+)\)$/.exec(palette[key]);
    return alias ? resolve(alias[1]) : palette[key];
  };
  return resolve;
}

function luminance(hex: string) {
  return [1, 3, 5]
    .map((offset) => parseInt(hex.slice(offset, offset + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
}

/** WCAG contrast ratio of two `#rrggbb` colours. */
export function contrastRatio(a: string, b: string) {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (light + 0.05) / (dark + 0.05);
}
