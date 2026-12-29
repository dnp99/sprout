import { localCalendarDate, shiftCalendarDate } from "../calendar";
import { frequentSpots, recentWindow } from "../places";
import { expenseContributionCents } from "../transactions/reimbursement";
import { shiftMonthKey } from "../trends";
import type { Category, Transaction } from "../types";
import { withExtraLines } from "./extra-lines";
import { isFixedCost, isSensitive } from "./sensitive";

/** What Sprout noticed. Facts describe recorded history only and never predict.
 * `lines` are the message keys whose wording fits the fact. */
export interface NoteFact {
  kind: NoteKind;
  lines: string[];
  /** Milestones happen once; this names the one reached. */
  once?: string;
  place?: string;
  category?: string;
  count?: number;
  amountCents?: number;
}
export type NoteKind =
  | "milestone"
  | "away"
  | "budgetKept"
  | "budgetStreak"
  | "totalDown"
  | "categoryDown"
  | "spot"
  | "quiet"
  | "streak";

export interface NoteInput {
  transactions: Transaction[];
  categories: Category[];
  /** Monthly budget pool; 0 when never set. */
  budgetCents: number;
  /** A past month's own budget. Without it the current one is used: a group's notes say
   * nothing about past budgets. */
  budgetFor?: (month: string) => { poolCents: number; budgets: Record<string, number> };
  /** YYYY-MM-DD on this device. */
  today: string;
  /** Earlier days this device opened Home, oldest first. */
  visits: string[];
}

const MIN_SPOT_VISITS = 4;
const MIN_DROP_CENTS = 2000;
const MIN_DROP_SHARE = 0.15;
const MIN_STREAK_DAYS = 5;
const MIN_AWAY_DAYS = 7;
const MIN_QUIET_DAYS = 3;
/** Fewer recorded days than this and a month was probably not tracked. */
const MIN_TRACKED_DAYS = 8;

const keys = (prefix: string, ...numbers: number[]) => numbers.map((n) => `${prefix}${n}`);
const dayOf = (row: Transaction) => row.occurredAt.slice(0, 10);
const loggedOn = (row: Transaction) =>
  row.createdAt ? localCalendarDate(new Date(row.createdAt)) : null;
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000);
}
/** Whole dollars, rounded down, so praise never claims more than was saved. */
const wholeDollars = (cents: number) => Math.floor(cents / 100) * 100;
const sum = (rows: Transaction[]) =>
  rows.reduce((total, row) => total + expenseContributionCents(row), 0);

/** Whether this month's recorded spending is already past the budget. */
export function isOverBudget(transactions: Transaction[], today: string, budgetCents: number) {
  if (budgetCents <= 0) return false;
  const spent = transactions.filter(
    (row) =>
      !row.isIncome &&
      !row.excludeFromBudget &&
      row.occurredAt.startsWith(today.slice(0, 7)) &&
      dayOf(row) <= today,
  );
  return sum(spent) > budgetCents;
}

/** Every Personal fact that holds today, most notable first. */
export function noteFacts(input: NoteInput): NoteFact[] {
  return withExtraLines(ownFacts(input), "personal");
}

/** The facts with the original lines, whose wording can depend on the fact. */
export function ownFacts(input: NoteInput): NoteFact[] {
  const { today, budgetCents, categories } = input;
  const month = today.slice(0, 7);
  const dayOfMonth = Number(today.slice(8));
  const rows = input.transactions.filter((row) => dayOf(row) <= today);
  const spending = rows.filter((row) => !row.isIncome && !row.excludeFromBudget);
  // A shared expense lands here by itself, so it says nothing about this person's
  // own logging or where they went.
  const own = rows.filter((row) => !row.groupLink);
  const inMonth = (key: string, upToDay = 31) =>
    spending.filter(
      (row) => row.occurredAt.startsWith(key) && Number(dayOf(row).slice(8)) <= upToDay,
    );
  const thisMonth = inMonth(month);

  const facts: NoteFact[] = [...milestones(own, today)];
  const streak = loggingStreak(own, today);
  const streakFact: NoteFact[] =
    streak >= MIN_STREAK_DAYS
      ? [
          {
            kind: "streak",
            // Comparing with a gym membership needs more than a week.
            lines: keys("streak", 1, 2, 3, 4, ...(streak >= 10 ? [5] : [])),
            count: streak,
          },
        ]
      : [];
  // Nobody over budget wants a joke about spending; praise for logging is still kind.
  if (isOverBudget(input.transactions, today, budgetCents)) return [...facts, ...streakFact];

  const away = daysAway(own, input.visits, today);
  if (away) facts.push({ kind: "away", lines: keys("away", 1, 2, 3), count: away });

  const lastMonth = shiftMonthKey(month, -1);
  const lastMonthRows = inMonth(lastMonth);
  const lastBudgetCents = input.budgetFor?.(lastMonth).poolCents ?? budgetCents;
  if (dayOfMonth <= 7 && lastBudgetCents > 0 && tracked(lastMonthRows)) {
    const left = lastBudgetCents - sum(lastMonthRows);
    if (left > 0)
      facts.push({
        kind: "budgetKept",
        lines: keys("budgetKept", 1, 2, ...(left >= 1000 ? [3] : [])),
        amountCents: wholeDollars(left),
      });
  }

  const family = categoryFamilies(categories);
  const teasable = categories.filter(
    (category) =>
      category.budgetGroup !== "fixed" &&
      !isFixedCost(category.name) &&
      // One private subcategory rules out the total it is part of.
      !isSensitive(...[...family.get(category.id)!].map((id) => nameOf(categories, id))),
  );
  const of = (category: Category, list: Transaction[]) =>
    list.filter((row) => row.categoryId && family.get(category.id)!.has(row.categoryId));

  // Amounts are additive, as on the Budget page: spending filed under a subcategory
  // is judged against everything planned for its family.
  const familyBudget = ({ id }: Category, key: string) => {
    const budgets = input.budgetFor?.(key).budgets;
    return categories.reduce(
      (cents, c) =>
        cents + (family.get(id)!.has(c.id) ? (budgets?.[c.id] ?? c.monthlyBudgetCents) : 0),
      0,
    );
  };

  if (dayOfMonth <= 10) {
    const best = teasable
      .filter((category) => category.monthlyBudgetCents > 0)
      .map((category) => ({
        category,
        count: monthsUnder(
          (key) => familyBudget(category, key),
          (key) => of(category, inMonth(key)),
          month,
        ),
      }))
      .sort((a, b) => b.count - a.count)[0];
    if (best?.count >= 3)
      facts.push({
        kind: "budgetStreak",
        lines: keys("budgetStreak", 1, 2, 3),
        category: best.category.name,
        count: best.count,
      });
  }

  // Compared through the same day, and only for someone still recording: spending
  // that was never logged is not a saving.
  const recording = own.some((row) => dayOf(row) >= shiftCalendarDate(today, -3));
  if (dayOfMonth >= 7 && thisMonth.length >= 5 && recording) {
    const before = inMonth(lastMonth, dayOfMonth);
    const drop = (now: Transaction[], then: Transaction[]) => {
      const cents = sum(then) - sum(now);
      return cents >= MIN_DROP_CENTS && cents >= sum(then) * MIN_DROP_SHARE ? cents : 0;
    };
    const total = drop(thisMonth, before);
    if (total)
      facts.push({
        kind: "totalDown",
        lines: keys("totalDown", 1, 2, 3, 4),
        amountCents: wholeDollars(total),
      });
    const category = teasable
      .filter((item) => !item.parentId)
      .map((item) => ({ item, cents: drop(of(item, thisMonth), of(item, before)) }))
      .sort((a, b) => b.cents - a.cents)[0];
    if (category?.cents)
      facts.push({
        kind: "categoryDown",
        lines: categoryLines(category.item.name),
        category: category.item.name,
        amountCents: wholeDollars(category.cents),
      });
  }

  // Counted like the Frequent spots card, but over 30 days, which the lines mention: a
  // month that has just started has too few visits to joke about.
  const spot = frequentSpots(input.transactions, {
    ...recentWindow(new Date(`${today}T12:00:00`)),
    limit: 10,
    minVisits: MIN_SPOT_VISITS,
  }).find((place) =>
    // An uncategorized place could be anything, so it stays private too.
    place.rows.every(
      (row) =>
        row.categoryId &&
        !isFixedCost(row.categoryName) &&
        !isSensitive(row.merchant, row.categoryName, parentName(categories, row.categoryId)),
    ),
  );
  if (spot)
    facts.push({
      kind: "spot",
      lines: keys("spot", 1, 2, 3, 4, 5, 6, 7, 8),
      place: spot.name,
      count: spot.visits,
    });

  const quiet = quietDays(rows, spending, input.visits, today);
  if (quiet) facts.push({ kind: "quiet", lines: keys("quiet", 1, 2, 3, 4), count: quiet });
  return [...facts, ...streakFact];
}

function categoryLines(name: string): string[] {
  if (/dining|restaurant|takeout|take-out|eating out|fast food|\bresto|外卖|外賣|餐/i.test(name))
    return keys("categoryDown", 1, 2, 3, 4, 5);
  if (/shopping|cloth|magasinage|vêtement|购物|購物/i.test(name))
    return keys("categoryDown", 2, 3, 4, 6);
  return keys("categoryDown", 2, 3, 4);
}

const nameOf = (categories: Category[], id: string) =>
  categories.find((category) => category.id === id)?.name;
function parentName(categories: Category[], id: string) {
  const parent = categories.find((category) => category.id === id)?.parentId;
  return parent ? nameOf(categories, parent) : undefined;
}
/** Each category with its direct children; the organizer allows two levels. */
function categoryFamilies(categories: Category[]): Map<string, Set<string>> {
  return new Map(
    categories.map(({ id }) => [
      id,
      new Set([id, ...categories.filter((child) => child.parentId === id).map((c) => c.id)]),
    ]),
  );
}

const tracked = (rows: Transaction[]) => new Set(rows.map(dayOf)).size >= MIN_TRACKED_DAYS;

/** Finished months in a row with some spending, each within its own budget. */
function monthsUnder(
  budgetIn: (month: string) => number,
  rowsIn: (month: string) => Transaction[],
  month: string,
) {
  let count = 0;
  while (count < 12) {
    const key = shiftMonthKey(month, -(count + 1));
    const cents = sum(rowsIn(key));
    if (cents <= 0 || cents > budgetIn(key)) break;
    count++;
  }
  return count;
}

/** Days in a row with something logged, ending today or yesterday. */
function loggingStreak(rows: Transaction[], today: string): number {
  const days = new Set(rows.map(loggedOn));
  let day = days.has(today) ? today : shiftCalendarDate(today, -1);
  let count = 0;
  for (; days.has(day); day = shiftCalendarDate(day, -1)) count++;
  return count;
}

/** Days since this device last opened Home. Logging in between, such as from
 * another device, means the person never left. */
function daysAway(rows: Transaction[], visits: string[], today: string): number | null {
  const last = visits.filter((day) => day < today).at(-1);
  if (!last) return null;
  const days = daysBetween(last, today);
  const active = rows.some((row) => {
    const logged = loggedOn(row);
    return logged !== null && logged > last && logged < today;
  });
  return days >= MIN_AWAY_DAYS && !active ? days : null;
}

/** Full days without spending. An empty week may only mean nothing was logged, so
 * this needs proof that the person was around: two visits, or another record. */
function quietDays(rows: Transaction[], spending: Transaction[], visits: string[], today: string) {
  const last = spending.map(dayOf).sort().at(-1);
  if (!last) return null;
  const days = daysBetween(last, today) - 1;
  const between = (day: string) => day > last && day < today;
  const around = visits.filter(between).length >= 2 || rows.some((row) => between(dayOf(row)));
  return days >= MIN_QUIET_DAYS && days <= 14 && around ? days : null;
}

function milestones(rows: Transaction[], today: string): NoteFact[] {
  const milestone = (once: string): NoteFact => ({ kind: "milestone", lines: [once], once });
  const first = rows.map(loggedOn).reduce((a, b) => (!a || (b && b < a) ? b : a), null);
  if (!first) return [];
  const found: NoteFact[] = [];
  const age = daysBetween(first, today);
  // Windows rather than exact values: a day without opening Sprout must not lose one.
  if (age >= 365 && age <= 378) found.push(milestone("year1"));
  if (rows.length >= 500 && rows.length < 550) found.push(milestone("records500"));
  if (rows.length >= 100 && rows.length < 125) found.push(milestone("records100"));
  const lastMonth = shiftMonthKey(today.slice(0, 7), -1);
  const startedBefore = first <= `${lastMonth}-01` && first > `${shiftMonthKey(lastMonth, -1)}-01`;
  const logged = rows.filter((row) => loggedOn(row)?.startsWith(lastMonth));
  if (
    Number(today.slice(8)) <= 10 &&
    startedBefore &&
    new Set(logged.map(loggedOn)).size >= MIN_TRACKED_DAYS
  )
    found.push(milestone("month1"));
  return found;
}
