// Rebuilds src/lib/emoji-catalog/data/*.json from Emojibase (MIT,
// https://emojibase.dev). The package is 50 MB and we need about 1% of it, so it is
// unpacked by hand instead of being a dependency:
//
//   npm pack emojibase-data@18.0.0 && tar xzf emojibase-data-18.0.0.tgz
//   node scripts/build-emoji-data.mjs ./package
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const source = process.argv[2];
if (!source) throw new Error("Pass the unpacked emojibase-data folder.");
const read = (path) => JSON.parse(readFileSync(join(source, path), "utf8"));

const LOCALES = { "en-CA": "en", "fr-CA": "fr", "zh-Hans": "zh", "zh-Hant": "zh-hant" };
// Newer emoji show as an empty box on phones that have not been updated.
const NEWEST = 16;
const tooNew = new Set(
  Object.entries(read("versions/emoji.json"))
    .filter(([version]) => Number(version) > NEWEST)
    .flatMap(([, codes]) => codes),
);
// Emojibase group → our section. Group 2 is skin tones and hair, not whole emoji.
const SECTIONS = {
  0: "people",
  1: "people",
  3: "nature",
  4: "food",
  5: "travel",
  6: "activities",
  7: "objects",
  8: "symbols",
  9: "flags",
};

for (const [locale, folder] of Object.entries(LOCALES)) {
  const rows = read(`${folder}/compact.json`)
    .filter((entry) => SECTIONS[entry.group] && !tooNew.has(entry.hexcode))
    .sort((a, b) => a.order - b.order)
    .map((entry) => [
      entry.unicode,
      entry.label,
      (entry.tags ?? []).join(" "),
      SECTIONS[entry.group],
    ]);
  writeFileSync(
    new URL(`../src/lib/emoji-catalog/data/${locale}.json`, import.meta.url),
    `[\n${rows.map((row) => JSON.stringify(row)).join(",\n")}\n]\n`,
  );
  console.log(locale, rows.length);
}
