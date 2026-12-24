# Mobile transaction scopes

Transactions starts in All. On phones, All / Expenses / Income is the first field in
the filter panel (`FilterDraft.kind`), so it commits with **Apply filters** and Reset
returns it to All. An applied Expenses or Income shows as a removable chip and counts
toward the filter badge. The control matches Week/Month and supports tapping,
horizontal swipes and left/right arrow keys. Personal and Group share it; desktop keeps
its type chips in the toolbar, where the panel neither shows nor changes the type.

`FilterConfig.forKind` marks a panel that owns the type and returns each type's
options, so the category field becomes an income-source field as soon as Income is
picked, before applying. `withDraftKind` clears category and source choices only when
crossing between Income and the other two, which use different lists.

## Personal

`mobileTxnScope` is a UI-only store value, initially `all`, independent of desktop
transaction-type state. `filterScopedTransactions` first restricts to that scope,
then applies secondary type, category, month/date, query and amount constraints.
Mobile Search retains the chosen primary scope and secondary type. Sort and bulk
actions operate on the resulting list; changing primary/secondary filters clears
bulk selection so hidden rows cannot be mutated accidentally.

Reimbursement, Uncategorized and Excluded remain secondary chips. Tapping an
active chip again clears it. Uncategorized is not offered in Income; reimbursements
remain in All under their existing distinct money classification rather than
being reclassified as earned income or spending. Income offers an income-source
selector instead of expense categories. Moving to or from Income clears the
category/source selection; All and Expenses share categories, so it stays. Financial monthly summaries retain
their existing accounting definitions.

## Group

Group combines the selected kind with its existing payer, query and date scope.
The optional validated `kind` query parameter (`expense` or `income`) filters the
complete authorized ledger before pagination, counting and match-based bulk
selection. Omitted/All kind preserves the existing request and server behavior.
Refund records remain visible in All with their existing separate semantics.

The responsive Group shell strips the mobile-only kind from effective filters on
desktop, including after resize, so the desktop ledger never inherits an invisible
mobile filter. Switching back to mobile restores its chosen scope. Group changes
retain the existing group-id isolation; scope defaults to All for another group.
No schema or monetary calculations change.
