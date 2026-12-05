# Manual transaction requirements

Personal and Groups require an amount when adding transactions on mobile or
desktop. Expenses and reimbursements require a category. Income has its own
optional **Income source** field. A group merchant refund inherits the original
expense's category.

`src/lib/transactions/requirements.ts` is the common pure policy. Drafts need a
positive integer-cent amount and require a nonblank category ID for expenses
and reimbursements. Signed API amounts use
the same integer/nonzero validation, allowing negative stored expenses. The
helper returns stable issue keys; messages in `transactionRequirements` cover
all four locales. No floats or display-currency conversions enter this logic.

Both Personal Save buttons, the Personal store's `commitAdd`, and the Group
entry form use the shared policy. Save remains disabled until requirements are
met. Category uses a visible asterisk; the amount display has no visible label
and retains an accessible Amount label. There is no required-fields sentence.
Required inputs expose their state to assistive technology. Invalid
interactions or submit attempts show a red outline and inline error on the
amount box/category picker; correcting the value clears it immediately. Untouched
drafts stay neutral. A new Personal draft begins with no category instead
of silently choosing the first budget category. Explicit category context can
still prefill an expense draft. Switching to Income replaces the expense
category picker with **Income source**, and switching back restores the
expense draft's category. A source can be created from the picker area while
keeping the rest of the transaction draft. Unassigned income still counts
toward total income.

The shared desktop category picker has a higher-contrast perimeter and a
separate header surface so the dropdown stays visible over the transaction
dialog. The open trigger retains a focus-colored edge and points its chevron
up. Invalid category inputs retain their validation styling.

## Server enforcement

- `POST /api/transactions` enables the manual category policy through
  `validateCreateTransaction(..., { requireCategory: true })` and checks that the
  category or income source belongs to the signed-in user. New manual income
  writes clear any category sent by an older client.
- Group manual entry operations enable required validation inside `saveEntry`.
  Validation occurs after merchant rules and refund inheritance resolve the
  effective category. Group income writes validate the optional source against
  the current group under the existing group lock.
- A new refund of an older uncategorized expense must wait until the original
  expense is categorized. The form explains this; submitting a different
  category cannot bypass the inherited-category check on the server.

Edits to existing uncategorized records remain possible so users can repair
them. Imports and automated records without an explicit income source show as
unassigned. Existing records are left in place when the schema adds the
nullable Group income-source reference.
