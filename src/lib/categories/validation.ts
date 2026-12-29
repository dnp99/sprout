/** Validation for creating a category. Pure — no DB access. */
import { isUuid } from "@/lib/uuid";

export const CATEGORY_NAME_MAX_LENGTH = 60;

export interface CategoryInput {
  name: string;
  emoji: string;
  color: string;
  monthlyBudgetCents: number;
  budgetGroup: "fixed" | "flexible" | null;
  /** Only read when creating; the organizer moves existing categories. */
  parentId?: string | null;
}

export type CategoryValidationResult =
  { ok: true; value: CategoryInput } | { ok: false; errors: string[] };

export function validateCategory(body: unknown): CategoryValidationResult {
  const input = (body ?? {}) as Record<string, unknown>;
  const errors: string[] = [];

  const name = typeof input.name === "string" ? input.name.trim() : "";
  if (!name) errors.push("name is required");
  if (name.length > CATEGORY_NAME_MAX_LENGTH) errors.push("name must be 60 characters or fewer");

  const emoji = typeof input.emoji === "string" && input.emoji.trim() ? input.emoji.trim() : "🏷️";
  const color =
    typeof input.color === "string" && input.color.trim() ? input.color.trim() : "#c98a5a";

  let monthlyBudgetCents = 0;
  if (input.monthlyBudgetCents !== undefined) {
    if (
      typeof input.monthlyBudgetCents !== "number" ||
      !Number.isInteger(input.monthlyBudgetCents) ||
      input.monthlyBudgetCents < 0
    ) {
      errors.push("monthlyBudgetCents must be a non-negative integer");
    } else {
      monthlyBudgetCents = input.monthlyBudgetCents;
    }
  }

  const budgetGroup = input.budgetGroup;
  if (
    budgetGroup !== undefined &&
    budgetGroup !== null &&
    budgetGroup !== "fixed" &&
    budgetGroup !== "flexible"
  ) {
    errors.push("budgetGroup must be fixed, flexible, or null");
  }

  const parentId = input.parentId;
  if (parentId !== undefined && parentId !== null && !isUuid(parentId))
    errors.push("parentId must be a category id or null");

  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: {
      name,
      emoji,
      color,
      monthlyBudgetCents,
      budgetGroup: budgetGroup === "fixed" || budgetGroup === "flexible" ? budgetGroup : null,
      ...(isUuid(parentId) && { parentId }),
    },
  };
}
