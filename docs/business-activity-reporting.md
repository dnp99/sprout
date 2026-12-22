# Business activity reporting

Businesses let someone distinguish activity for a side business without
changing their personal budget categories or income sources. A business is an
optional label that can be applied to either an income or expense transaction.

## Managing businesses

Settings → **Businesses** creates and manages the labels, the same way on phones
and desktop. Each has a name, icon and accent colour. `BusinessesPanel` lists
them, and `settings/businesses/` holds the row and the form.

- **Rows** show this month's income, spending and net from the loaded ledger
  (`businessMonthActivity()`, with the same refund and exclusion rules as the
  business's transaction page). "No activity this month" appears only once
  transactions have loaded. Selecting a row opens the business's transactions.
- **The icon's circle is tinted with the business's colour.** Icons normally have
  no holder; this one stays because the colour identifies the business. The icon
  itself uses normal ink, so any chosen colour stays readable.
- **Add and Edit share one form** for name, icon and colour, built on
  `CategoryIdentityFields`. Changes are saved together, and a failed save keeps
  what was typed. Editing keeps every existing assignment.
- **Delete** says how many transactions of any date use the business
  (`transactionCount` from the server). They stay and only lose the label, so
  history and budget totals are never lost.

## Assigning a business

The Add Transaction and Edit Transaction forms on desktop and mobile include an
optional **Business** picker. It is intentionally separate from:

- **Categories**, which describe an expense's budget purpose.
- **Income sources**, which describe where positive income came from.

For example, a Yoga class payment can be both `Income source: Side business`
and `Business: Yoga`; studio rent can be `Category: Rent` and `Business: Yoga`.
This keeps the personal budget accurate while retaining a future profit-and-loss
view for the business.
