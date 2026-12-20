import { expect, it } from "vitest";
import { payerChartColor } from "./chart-colors";

it("assigns payer series by order and repeats after six", () => {
  expect(payerChartColor(0)).toBe(payerChartColor(6));
  expect(payerChartColor(1)).not.toBe(payerChartColor(0));
});
