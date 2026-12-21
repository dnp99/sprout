import { expect, it } from "vitest";
import { validateBudgetPlan } from "./validation";

const id = "3f2b8c1e-6d4a-4f7b-9c2d-1a2b3c4d5e6f";

it("accepts a partial plan and defaults what is missing", () => {
  expect(validateBudgetPlan({ allocations: { [id]: 60000 } })).toEqual({
    ok: true,
    value: { allocations: { [id]: 60000 }, expectedIncome: {}, newIncomeSources: [] },
  });
});

it("trims new sources and supplies an icon", () => {
  const result = validateBudgetPlan({
    budgetPoolCents: 0,
    newIncomeSources: [{ name: " Tutoring ", expectedMonthlyCents: 5000 }],
  });
  expect(result.ok && result.value.budgetPoolCents).toBe(0);
  expect(result.ok && result.value.newIncomeSources).toEqual([
    { name: "Tutoring", emoji: "💰", expectedMonthlyCents: 5000 },
  ]);
});

it.each([
  { budgetPoolCents: -1 },
  { budgetPoolCents: 10.5 },
  { budgetPoolCents: 2_147_483_648 },
  { allocations: { [id]: "600" } },
  { allocations: { [id]: -1 } },
  { allocations: { nope: 1 } },
  { allocations: [1] },
  { expectedIncome: { [id]: 1.5 } },
  { newIncomeSources: [{ name: "", expectedMonthlyCents: 1 }] },
  { newIncomeSources: [{ name: "x".repeat(61), expectedMonthlyCents: 1 }] },
  { newIncomeSources: [null] },
])("rejects %j", (body) => {
  expect(validateBudgetPlan(body).ok).toBe(false);
});
