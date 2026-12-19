# 037 — Align the Personal transaction modal with Group

**Status:** Completed 2026-12-19. Save, field order, chips and More details were
checked for Personal and Group, Add and Edit, at 1280×800, 1440×900, 375×812 and
390×844 in light and dark (Vibrant appearance, desktop browser emulation; not on a
physical phone). Standing doc:
[`docs/shared-transaction-entry.md`](../../docs/shared-transaction-entry.md).

## Problem

The Group Add/Edit transaction modal is the mature one: amount first, an
Expense/Income segmented control, category with **Frequent** chips, merchant
with **Recent** chips, date beside **Paid by**, extras tucked under **More
details**, and **Save pinned in a footer** (desktop) or the header (mobile) so
it's always reachable.

The Personal **Edit** modal on desktop still uses an older layout: uppercase
labels (DATE, MERCHANT, AMOUNT…), every field stacked full-width (Date,
Merchant, Amount, Transaction type, Category, Business, Note, Exclude from
budget…), and Save at the very bottom of the scroll — you have to scroll to
save.

## What the code shows

| Modal                               | Shell                                         | Fields                                                              | Save                            |
| ----------------------------------- | --------------------------------------------- | ------------------------------------------------------------------- | ------------------------------- |
| Group Add/Edit (desktop + mobile)   | `TransactionDialog`                           | `EntryForm` → shared `TransactionEntryFields`                       | pinned (footer / mobile header) |
| Personal **Add** (desktop + mobile) | `TransactionDialog` (`NewTransactionDialog`)  | `AddForm` → shared `TransactionEntryFields`                         | pinned                          |
| Personal **Edit — mobile**          | `TransactionDialog` (`TransactionDetail.tsx`) | `EditTransactionForm sharedLayout` → shared fields                  | pinned                          |
| Personal **Edit — desktop**         | old `Modal` (`web/EditTransactionModal.tsx`)  | `EditTransactionForm` **legacy branch** + its own uppercase `Field` | at the bottom of the scroll ❌  |

So the shared shell and fields already exist, and mobile Personal Edit
already uses them. **The outlier is desktop Personal Edit**, which skips the
shared shell and renders the legacy branch of `EditTransactionForm`
(~190 lines kept only for that one screen).

Smaller gaps between Personal and Group once both are on the shared shell:

- Personal **Edit** has no Frequent-category / Recent-merchant chips (Group
  Edit and Personal Add do).
- The Frequent/Recent quick-pick logic is copy-pasted in `AddForm.tsx` and
  `groups/EntryForm.tsx` (would become a third copy for Edit).
- Group's date row pairs **Date + Paid by** in two columns; Personal's date row
  is full-width, so Personal is one row taller than it needs to be.

## Goal

- Personal Add and Edit, on desktop and mobile, use **the same shell, field
  order, chips and pinned Save** as Group.
- **Save is reachable without scrolling** at common sizes (desktop 1280×800,
  laptop 1440×900, phone 375×812 and 390×844) for Add and Edit, Personal and
  Group. Extras live in **More details**, collapsed by default.
- Personal-only controls keep working: Business, Exclude from budget,
  Reimbursement mode, Income source (+ Add source), Recorded time, Delete.
- No change to how Personal saves (its update adapter, validation and money
  handling stay as-is).

## Target layout (both ledgers)

```
┌ Add transaction  [Personal ▾]                         ✕ ┐   ← Edit: "Edit transaction"
│ Amount *                                    Calculator  │
│ [ $7.55                                              ]  │
│ ( Expense | Income | Reimbursement )                   │   ← Group: Expense | Income
│ Category                                               │
│ [ 🚌 Transport / Parking                           ▾ ]  │
│ Frequent  (🛒 Groceries) (🚌 Transport) (☕ Food)  See more │
│ Merchant / description *                               │
│ [ Humber parking                                    ]  │
│ Recent    (Humber parking) (Costco) (Grapes)  See more │
│ Transaction date *          │ Business                 │   ← Group: Paid by
│ [ Dec 1, 2026          📅 ] │ [ No business       ▾ ]  │
│ ▸ More details                                         │   ← note, exclude from budget,
│                                                        │     recorded time
├────────────────────────────────────────────────────────┤
│ [ Delete ]                                  [  Save  ] │   ← pinned footer (desktop)
└────────────────────────────────────────────────────────┘
```

Mobile: the same field order in the full-screen sheet; Save in the header
(already how `TransactionEntryForm` works), Delete at the bottom of More
details for Edit.

## Changes

### 1. Desktop Personal Edit uses the shared shell

- `web/EditTransactionModal.tsx`: replace `Modal` + legacy form with
  `TransactionDialog` + `EditTransactionForm sharedLayout` — the same
  composition `mobile/screens/TransactionDetail.tsx` already uses. Pass
  `onBusyChange` so the close button is ignored while saving.
- Delete the legacy branch of `EditTransactionForm` and its local uppercase
  `Field`, then drop the `sharedLayout` prop (it becomes the only layout).
  This removes ~190 lines and brings the file well under the ~500-line ceiling.
- Make sure anything only the legacy branch rendered still exists in the
  shared layout (income-source picker + Add source, Exclude from budget,
  Business, Recorded time). Audit against `EditTransactionForm.test.tsx`.

### 2. One quick-pick hook

- Extract `useEntryQuickPicks({ rows, categories, enabled })` (e.g.
  `src/hooks/useEntryQuickPicks.ts`) wrapping `frequentCategoryIds` +
  `recentMerchantNames`, with archived categories filtered.
- Use it in `AddForm`, `groups/EntryForm` and `EditTransactionForm`, so
  Personal Edit gets the same Frequent/Recent chips as everyone else and the
  logic exists once. Unit-test the hook (ordering, archived filtering, income
  → no category chips).

### 3. Two-column date row for Personal

- Pass Personal's **Business** select as `dateCompanion` (the slot Group uses
  for **Paid by**) in Add and Edit, instead of rendering it as a full-width
  field. Saves a row; layouts match. On phones the two columns already stack
  or fit the same way Group's do. (See Q1.)

### 4. More details holds the extras

- Personal: Note, Exclude from budget and Recorded time go inside **More
  details** (Group already puts its extras there via `extrasInDetails`).
- Keep **More details** collapsed by default, but auto-open it on Edit when
  one of its fields has a value (e.g. a note or Exclude from budget is on),
  so nothing saved is hidden. (See Q2.)

### 5. Pinned Save everywhere

- Already provided by `TransactionEntryForm` for every adapter on the shared
  shell; after step 1 it covers desktop Personal Edit too.
- Edit footer: **Delete** (secondary, left) and **Save** (primary, right),
  matching Group's footer order.

## Verification

- Browser checks for each of: Personal Add, Personal Edit, Group Add, Group
  Edit × desktop (1280×800, 1440×900) and phone (375×812, 390×844) × light
  and dark: Save visible without scrolling; field order matches the target;
  chips present; More details collapsed except when it has saved values.
- Personal Edit still saves every field (expense, income with source,
  reimbursement, business, exclude from budget, note, date) and Delete still
  works; existing tests updated, plus a test that desktop Edit renders inside
  `TransactionDialog`.
- `npm run lint`, `npm run test`, `npm run build`.
- Update `docs/design-system.md` (transaction modal section) and the
  transaction-entry doc to say there is one modal layout for both ledgers.

## Build slices

1. Desktop Personal Edit → shared shell; delete the legacy branch.
2. `useEntryQuickPicks` hook; chips in Personal Edit.
3. Business as date companion; extras into More details; auto-open on Edit.
4. Verification pass + docs.

## Decisions (2026-12-12)

All three recommendations below were accepted.

### Questions as asked

1. **What sits beside the date in Personal?** Business (closest match to
   Group's Paid by), or keep the date full-width? → _Business._
2. **More details on Edit:** always collapsed, or open when it has saved
   values? → _Open when it has saved values._
3. **Reimbursement** is a third segment in Personal. Keep it in the
   segmented control (three options) or move it into More details? → _Keep it
   in the segmented control; it changes what the record is._
