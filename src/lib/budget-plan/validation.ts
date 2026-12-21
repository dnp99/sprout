/** Validation for saving a whole monthly plan at once. Pure — no DB access. */

/** Postgres `integer`, which every cents column uses. */
const MAX_CENTS = 2_147_483_647;
const MAX_ROWS = 500;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface NewIncomeSource {
  name: string;
  emoji: string;
  expectedMonthlyCents: number;
}

/** Only what changed. Amounts are keyed by category or income source id, so a
 *  save never rewrites a name or icon that was edited somewhere else. */
export interface BudgetPlanPatch {
  budgetPoolCents?: number;
  allocations: Record<string, number>;
  expectedIncome: Record<string, number>;
  newIncomeSources: NewIncomeSource[];
}

export type BudgetPlanValidationResult =
  { ok: true; value: BudgetPlanPatch } | { ok: false; errors: string[] };

const isCents = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= MAX_CENTS;

function amounts(value: unknown, field: string, errors: string[]): Record<string, number> {
  if (value === undefined) return {};
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    errors.push(`${field} must be an object of cents by id`);
    return {};
  }
  const entries = Object.entries(value);
  if (entries.length > MAX_ROWS) errors.push(`${field} has too many entries`);
  if (entries.some(([id]) => !UUID.test(id))) errors.push(`${field} has an invalid id`);
  if (entries.some(([, cents]) => !isCents(cents)))
    errors.push(`${field} must contain non-negative integer cents`);
  return Object.fromEntries(entries) as Record<string, number>;
}

export function validateBudgetPlan(body: unknown): BudgetPlanValidationResult {
  const input = (body ?? {}) as Record<string, unknown>;
  const errors: string[] = [];

  const pool = input.budgetPoolCents;
  if (pool !== undefined && !isCents(pool))
    errors.push("budgetPoolCents must be a non-negative integer");

  const allocations = amounts(input.allocations, "allocations", errors);
  const expectedIncome = amounts(input.expectedIncome, "expectedIncome", errors);

  const newIncomeSources: NewIncomeSource[] = [];
  const sources = input.newIncomeSources ?? [];
  if (!Array.isArray(sources) || sources.length > MAX_ROWS) {
    errors.push("newIncomeSources must be a list");
  } else {
    for (const source of sources as Record<string, unknown>[]) {
      const name = typeof source?.name === "string" ? source.name.trim() : "";
      const emoji = typeof source?.emoji === "string" ? source.emoji.trim() : "";
      const cents = source?.expectedMonthlyCents;
      if (!name || name.length > 60) errors.push("income source name must be 1–60 characters");
      else if (!isCents(cents)) errors.push("expected income must be non-negative integer cents");
      else newIncomeSources.push({ name, emoji: emoji || "💰", expectedMonthlyCents: cents });
    }
  }

  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: {
      ...(isCents(pool) ? { budgetPoolCents: pool } : {}),
      allocations,
      expectedIncome,
      newIncomeSources,
    },
  };
}
