# Store logos

Desktop transaction rows, in Personal and groups, open with the store's logo, or its first
letter when Sprout has none (`MerchantMark`). The next column names the
category in words, without an icon. Phone rows have no such column and open with the category's emoji.
People can choose either for both layouts in [Appearance](appearance.md#icons).

## Where logos come from

Only Plaid, with bank purchases (`src/lib/bank-sync/logos.ts`). It sends a `logo_url` for stores
it knows, so small shops usually keep the letter. No other company is asked, and no store
name leaves Sprout for this.

1. After a sync is saved, stores that came with a logo and have none yet are downloaded and kept
   in `merchant_logos`. Only accounts and dates the person chose are used.
2. Our server fetches only from `*.plaid.com` over HTTPS, follows no redirects, and keeps only
   PNGs up to 200 KB (`download.ts`).
3. A bank connected before this existed has its history read once more. `logos_read_at` on the
   connection records that; it is cleared when a sync leaves some logos for the next one.
4. A failure never fails the sync. The first logo saved for a name stays and is not refreshed.

Plaid's public policy and API reference (read December 2026) neither allow nor forbid keeping
copies. We keep them so that browsers don't tell Plaid's image servers what someone looks at.

## Matching by name

The store's name is the only link, so manual entries, imports and group records get logos too.
`logoKeys` tries the whole name, then without anything in parentheses, then what comes before
" - ", then with trailing words in lower case dropped one at a time, each through `merchantKey`:
"Farm Boy", "farmboy", "FarmBoy (snacks)" and "Farm Boy lunch" are one store. The longest name
with a logo wins. A capitalized word is part of the name, so "Apple Tree Daycare" isn't Apple;
typed all in lower case, it would be.

## Privacy

- `merchant_logos` is shared by everyone and has no reference to a user or purchase, so it
  survives disconnecting and account deletion. The consent note and privacy page say so.
- The browser asks which names have a logo with `POST /api/merchant-logos` (signed in only), so
  names stay out of addresses. Rows on screen ask together, once per name (`client.ts`).
- `GET /merchant-logos/<id>` serves the image. The id is random and the image public, so it needs
  no sign-in and is cached for good. It is outside `/api`, where nothing is cached.
