"use client";

import { categoryLabel } from "@/lib/categories/labels";
import { CategoryMenuButton, type CategoryMenuButtonProps } from "./CategoryMenuButton";

/** The category field of a form. The hidden native select keeps form semantics
 * and adapters; choosing happens in the shared category menu. */
export function TransactionCategoryPicker(props: CategoryMenuButtonProps) {
  return (
    <>
      <select
        tabIndex={-1}
        aria-hidden="true"
        aria-label={props.label}
        aria-invalid={props.invalid || undefined}
        aria-describedby={props.describedBy}
        className="hidden"
        value={props.value}
        required={props.required}
        disabled={props.disabled}
        onChange={(event) =>
          props.onChange(event.target.value, event.target.selectedOptions[0]?.text ?? "")
        }
      >
        <option value="">{props.placeholder}</option>
        {props.categories.map((category) => (
          <option key={category.id} value={category.id}>
            {categoryLabel(props.categories, category)}
          </option>
        ))}
      </select>
      <CategoryMenuButton {...props} />
    </>
  );
}
