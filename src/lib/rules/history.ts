import { merchantKey, normalizeMerchant } from "@/lib/import/normalize";

/** What a ledger's own transactions say about each merchant. A rule is something
 *  a person decides; everything here is worked out from their records, so it
 *  follows corrections and never needs tidying. Pure and shared by Personal and
 *  groups, on the server (imports, captures, backlog) and in Settings. */

/** One categorized expense. Lists are always newest first. */
export interface HistoryRecord {
  merchant: string;
  categoryId: string;
}

export interface LearnedMerchant {
  /** The merchant's match key (merchantKey). */
  pattern: string;
  /** The merchant as last written, for display. */
  label: string;
  categoryId: string;
}

export interface MerchantRule {
  pattern: string;
  categoryId: string | null;
}

/** Recent enough to follow a change of habit, long enough to outvote a one-off. */
const RECENT = 5;
/** A rule is only questioned once the person has clearly moved on from it. */
const OUTDATED_AFTER = 3;

interface Dated {
  merchant: string;
  categoryId?: string | null;
  createdAt?: string;
}

const newestFirst =
  <T extends Dated>(day: (row: T) => string) =>
  (a: T, b: T) =>
    day(b).localeCompare(day(a)) || (b.createdAt ?? "").localeCompare(a.createdAt ?? "");

const toRecords = (rows: Dated[]): HistoryRecord[] =>
  rows.map((row) => ({ merchant: row.merchant, categoryId: row.categoryId! }));

/** Personal expenses that show a choice. A share copied in from a group is left
 *  out: its category comes from the group's record, not from this ledger. */
export function personalHistory(
  rows: readonly (Dated & {
    amountCents: number;
    occurredAt: string;
    excludeFromBudget?: boolean;
    groupLink?: unknown;
  })[],
): HistoryRecord[] {
  return toRecords(
    rows
      .filter(
        (row) => row.amountCents < 0 && row.categoryId && !row.excludeFromBudget && !row.groupLink,
      )
      // Captures carry a time and typed entries don't, so compare days only.
      .sort(newestFirst((row) => row.occurredAt.slice(0, 10))),
  );
}

/** Group expenses that show a choice, without voided entries, refunds (they
 *  repeat their expense) or categories the group has archived. */
export function groupHistory(
  rows: readonly (Dated & { kind: string; occurredOn: string; voidedAt?: unknown })[],
  categories: readonly { id: string; archived: boolean }[],
): HistoryRecord[] {
  const active = new Set(categories.filter((c) => !c.archived).map((c) => c.id));
  return toRecords(
    rows
      .filter(
        (row) =>
          row.kind === "expense" && !row.voidedAt && row.categoryId && active.has(row.categoryId),
      )
      .sort(newestFirst((row) => row.occurredOn)),
  );
}

function recentByPattern(records: readonly HistoryRecord[], limit: number) {
  const recent = new Map<string, HistoryRecord[]>();
  for (const record of records) {
    const pattern = merchantKey(record.merchant);
    if (!pattern) continue;
    const seen = recent.get(pattern);
    if (!seen) recent.set(pattern, [record]);
    else if (seen.length < limit) seen.push(record);
  }
  return recent;
}

/** The category each merchant usually gets: one that at least two thirds of its
 *  last five expenses share. A merchant that sells everything has no usual
 *  category, so it is left out rather than guessed. Most recently used first. */
export function learnedMerchants(records: readonly HistoryRecord[]): Map<string, LearnedMerchant> {
  const learned = new Map<string, LearnedMerchant>();
  for (const [pattern, recent] of recentByPattern(records, RECENT)) {
    const counts = new Map<string, number>();
    for (const { categoryId } of recent) counts.set(categoryId, (counts.get(categoryId) ?? 0) + 1);
    const [categoryId, count] = [...counts].sort((a, b) => b[1] - a[1])[0];
    if (count * 3 >= recent.length * 2)
      learned.set(pattern, { pattern, label: recent[0].merchant, categoryId });
  }
  return learned;
}

/** Rules the person no longer follows, by pattern, with the category they use
 *  now: their last three choices all agree with each other and not the rule. */
export function outdatedRules(
  rules: readonly MerchantRule[],
  records: readonly HistoryRecord[],
): Map<string, string> {
  const recent = recentByPattern(records, OUTDATED_AFTER);
  const outdated = new Map<string, string>();
  for (const rule of rules) {
    const choices = recent.get(merchantKey(rule.pattern)) ?? [];
    const now = choices[0]?.categoryId;
    if (
      choices.length === OUTDATED_AFTER &&
      now !== rule.categoryId &&
      choices.every((choice) => choice.categoryId === now)
    )
      outdated.set(rule.pattern, now);
  }
  return outdated;
}

export type KnownCategory = { categoryId: string; source: "rule" | "history" };
export type MerchantCategorizer = (merchant: string) => KnownCategory | null;

/** An answer an older version saved automatically, back when every categorized
 *  merchant became a rule. No new ones are made. */
export interface EarlierAnswer extends MerchantRule {
  label?: string | null;
}

/** The earlier answers still worth using: merchants with no rule and no
 *  categorized expense. Any choice since then, even a mixed one, is better
 *  evidence than an old automatic answer. */
export function earlierAnswersInUse(
  earlier: readonly EarlierAnswer[],
  rules: readonly MerchantRule[],
  records: readonly HistoryRecord[],
): (EarlierAnswer & { categoryId: string })[] {
  const better = new Set(records.map((record) => merchantKey(record.merchant)));
  for (const rule of rules) if (rule.categoryId) better.add(merchantKey(rule.pattern));
  return earlier.filter(
    (answer): answer is EarlierAnswer & { categoryId: string } =>
      !!answer.categoryId && !better.has(merchantKey(answer.pattern)),
  );
}

/** The one order every automatic path follows before asking AI: a rule someone
 *  made, then what they usually choose, then an earlier automatic answer. */
export function merchantCategorizer(
  rules: readonly MerchantRule[],
  records: readonly HistoryRecord[],
  earlier: readonly EarlierAnswer[] = [],
): MerchantCategorizer {
  const byPattern = new Map(rules.map((rule) => [rule.pattern, rule.categoryId]));
  const byKey = new Map(rules.map((rule) => [merchantKey(rule.pattern), rule.categoryId]));
  const learned = new Map<string, { categoryId: string }>(learnedMerchants(records));
  for (const answer of earlierAnswersInUse(earlier, rules, records))
    learned.set(merchantKey(answer.pattern), answer);
  return (merchant) => {
    const key = merchantKey(merchant);
    if (!key) return null;
    // Two older rules can spell one merchant differently; the exact one wins.
    const rule = byPattern.get(normalizeMerchant(merchant)) ?? byKey.get(key);
    if (rule) return { categoryId: rule, source: "rule" };
    const usual = learned.get(key);
    return usual ? { categoryId: usual.categoryId, source: "history" } : null;
  };
}
