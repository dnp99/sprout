# State management

Sprout's client state lives in a single [Zustand](https://github.com/pmndrs/zustand)
store. One store holds all shared UI + server-cache state and every action/thunk,
for both the mobile and web surfaces. It's organized under
`src/state/`:

- [`types.ts`](../src/state/types.ts) — `AppState`, `AppActions`, `AppStore`.
- [`initial.ts`](../src/state/initial.ts) — the fresh personal/UI `initialState()`.
- [`groups.ts`](../src/state/groups.ts) — isolated household cache, request guards,
  and group mutations, composed into the same store.
- [`store.tsx`](../src/state/store.tsx) — stable exports for `StoreProvider`,
  `useStore`, and store types.
- [`create-store.ts`](../src/state/create-store.ts) — store construction and personal thunks.
- [`personal-loader.ts`](../src/state/personal-loader.ts) — abortable, identity-scoped personal reads.
- [`provider.tsx`](../src/state/provider.tsx) — per-request provider, appearance effects, selectors.
- [`reconcile.ts`](../src/state/reconcile.ts) — pure summary/transaction cache merges.

## Shape

- **`AppState`** — the data: server payloads (`user`, `categories`,
  `transactions`, `summary`, `goals`, `recurring`), navigation (`mobileScreen`,
  `webView`, …), the add flow, filters, report selections (the
  Trends period, month and spending/income side), app-level modal flags (including direct desktop
  category creation), and the auth/onboarding `flowStep`.
- **`AppActions`** — synchronous setters and async thunks (`login`, `saveGoal`,
  `setTransactionCategory`, `refresh`, …). Thunks read the live snapshot with
  `get()` and write with `set()`; `set()` merges shallowly (Zustand default).
- `AppStore = AppState & AppActions`.

Adding an action is a **single edit** — add it to `AppActions` and to the store
creator. There is no separate context value object or `useMemo` deps array to
keep in sync.

## Provider + SSR

The store is created per-provider via a lazy `useState` initializer inside
`StoreProvider` (wrapped once in `app/(localized)/layout.tsx`), so each server request gets a
fresh instance — no cross-request state bleed. `StoreProvider` also fires the
one-time `bootstrap()` auth check on mount (guarded against React strict-mode
double-invoke).

## Mutation reconciliation

The initial data load is intentionally two-phase: summary data paints the shell
first, then the potentially large transaction list streams into the store. A
successful transaction edit therefore reconciles its canonical PATCH response
into the working set immediately instead of waiting for that background list
request. When “apply to merchant” is selected, every currently loaded row with
the same normalized merchant receives the new category at once; the subsequent
server reload remains authoritative and catches any rows outside the loaded
window.

### Deletes

Deletes are optimistic in both ledgers. Rows leave the screen on confirmation, the
toast follows the server's answer, and totals refresh in the background. A failure
puts the rows back and shows an error toast.

- **Personal:** [`remove-transactions.ts`](../src/state/remove-transactions.ts) removes the
  rows and restores them on failure. Deleted ids are shared with the loaders, so a
  response already on its way cannot bring a row back. Reloading the open business
  view keeps its rows rather than blanking the list.
- **Group:** `groupHiddenIds` hides entries from the snapshot through
  [`withoutEntries`](../src/lib/groups/hidden-entries.ts); balances stay as the server
  computed them until the refresh. Group writes check the group revision, so
  `useGroupMutation` runs them one at a time, and `deleting` pauses Add and bulk
  writes until the refresh brings the new revision.

Personal reads share an abort signal and generation. A newer load, logout or
account change invalidates both phases, so a late transaction response cannot
replace a newer session's records. A revoked session clears both Personal and
Group financial state while preserving device preferences. On visible resume,
`useSessionResume` verifies the authenticated user before refreshing safe,
read-only views; active editing surfaces keep their draft baseline. Resume never
replays financial writes or recalculates Split. See [pwa.md](pwa.md) for the
online-first lifecycle and cache boundary.

## Consuming with selectors

Components subscribe to **just the slice they use** so an unrelated `set()`
doesn't re-render them (important given the 1,700–5,000-row transaction list).

```tsx
// One field — atomic selector:
const goals = useStore((s) => s.goals);

// Multiple fields — wrap in useShallow so a new object literal each render
// doesn't cause a re-render when the selected values are unchanged:
const { transactions, categories, set } = useStore(
  useShallow((s) => ({
    transactions: s.transactions,
    categories: s.categories,
    set: s.set,
  })),
);
```

Rules of thumb:

- **Always** select only what the component reads. Don't call `useStore()` with
  no selector (it re-renders on every change).
- Use `useShallow` (from `zustand/react/shallow`) for any selector that returns
  an object/array of multiple fields.
- Actions are stable references, so selecting them never triggers re-renders.

## Appearance preferences

`visualTheme` (Vibrant / Cozy) is independent of `themePref` and resolved `theme`
(System / Light / Dark). Shared preference helpers and the pre-paint script live
in `src/lib/appearance/`; `savePreferences` (`src/state/preferences.ts`)
saves themes and icon choices to the account.
See [appearance.md](appearance.md).

## Group financial context

Group route selection lives in URLs rather than replacing personal `webView`,
transactions, or budget state. A focused group slice holds `groupList`,
`groupListReady` (loaded once, so an empty list really means no groups),
`groupData`, loading/error state, and request/mutation helpers. Responses are
scoped by request generation and signed-in identity. Context teardown/logout
abort stale reads and clear group caches. Network retries retain their original
mutation ID/revision; server conflicts retain form drafts for review. See
[groups.md](groups.md) for lifecycle and polling rules.

`mobileTxnAllDates` is a transient Personal browsing preference (false initially).
It distinguishes default month browsing from an explicit All dates filter when
both date-bound fields are empty. Choosing a header month clears it; selecting
All dates sets it. It does not own selection or change record data.

Group polling/resume uses `loadGroup(..., background=true)`. Only a previously
loaded identical group/month/page/filter scope can refresh silently; explicit
navigation still raises loading, and background work cannot interrupt an active
foreground load. Transient background failures retain rows; authorization loss
still expires/clears inaccessible data. The 25-second poll never represents a
page reload. Personal reconciliation also retains empty loaded ledgers without
skeletons, and transient refresh failures no longer discard a usable shell.

## Shared Personal transaction filters

`txnQuery`, `txnCategoryIds`, `txnAmountMin`, `txnAmountMax` and `txnQuickType`
are read and written by both the phone (`Activity`) and desktop (`Transactions`)
layouts. They replaced the former `search*` / `web*` pairs. Group filters live in
`GroupLedgerFilters` and are never mixed with them. See
[transaction-filters.md](transaction-filters.md).
