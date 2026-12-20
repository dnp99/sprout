# Group Trends

Groups use the shared [Trends page](trends-reports.md). This page covers only
what differs.

- **Source:** `groupTrendSource` adapts the complete authorized `reportEntries`
  history. The paginated `entries` never stand in for a report that is still
  loading; the page shows placeholders instead.
- **Records:** voided records are removed, refunds keep their signed cents, and
  category names keep their full hierarchy.
- **Payer:** it comes from the record's actual payer, never its author or split.
  Records without one belong to Shared funds. Groups can filter by payer and
  group the list by who paid.
- **Figures:** Your share and You paid cover the same months as the headline.
  Share comes from each record's saved split. Net and percent saved are not
  shown, because a household ledger does not hold anyone's whole income.
- **Scope:** [`GroupApp`](../src/components/groups/GroupApp.tsx) holds the period
  and month. They are separate from the group's ledger month and from Personal
  Trends, and reset when another group is opened.

On phones the date picker opens as a bottom sheet (`ReportPickerSurface`, with
its rules in `src/app/group-trends.css`).
