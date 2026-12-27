import { expect, it } from "vitest";
import { pickerPosition } from "./picker-position";

const viewport = { width: 1280, height: 760 };
const field = (top: number) => ({ left: 400, top, bottom: top + 44, width: 500 });

it("opens below while there is comfortable room", () => {
  expect(pickerPosition(field(200), viewport)).toEqual({
    left: 400,
    width: 500,
    top: 250,
    maxHeight: 440,
  });
});
it("opens above a field near the bottom, attached to its top edge", () => {
  const position = pickerPosition(field(500), viewport);
  expect(position).toEqual({ left: 400, width: 500, bottom: 266, maxHeight: 440 });
});
it("uses the roomier side of a short window without leaving it", () => {
  const short = { width: 1280, height: 400 };
  expect(pickerPosition(field(100), short)).toMatchObject({ top: 150, maxHeight: 238 });
  expect(pickerPosition(field(260), short)).toMatchObject({ bottom: 146, maxHeight: 242 });
});
it("keeps a narrow field's menu readable and on screen", () => {
  const narrow = { ...field(200), left: 1200, width: 120 };
  expect(pickerPosition(narrow, viewport)).toMatchObject({ width: 340, left: 928 });
});
