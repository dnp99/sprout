# Overview spending insights

`buildOverviewInsights` supplies the spending preview on Overview in both
ledgers. The full report is the [Trends page](trends-reports.md), which has its
own view-model.

## Accounting rules

It delegates every series, including per-category current and comparison amounts,
to `buildOverviewSpendingComparison`. They share refund offsets, exclusion and
income rules, current-month day cutoffs and historical month ends. All monetary
amounts remain integer cents.

All nonzero categories across the two periods are included, so a category with
spending in only the earlier period is not lost. Unknown stored category IDs
retain their transaction name; null category IDs are translated as Uncategorized.
A net credit keeps its signed amount. The six-month average rounds per category
to integer cents, so summing category averages can differ slightly from the
aggregate average.

## Payers and Group records

Personal transactions belong to the account owner; no other payer is fabricated.
Group reports preserve the record's payer, including Shared funds for null
payers, and never confuse it with the author or split participants.

Group snapshots include `reportEntries`: the complete authorized, non-voided
ledger, independent of the 50-row transactions page and calendar range.
Comparisons therefore never run on a paginated sample. The group membership
check runs before this data is returned. Charts show loading until it arrives.
