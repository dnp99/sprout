import { compareRecordOrder } from "@/lib/record-order";
import { personalDayRow, type DayRow } from "@/lib/transactions/day-groups";
import type { Transaction } from "@/lib/types";
import type { BankGroupItem } from "./dto";

/** A row of an account's activity: a Personal record, or a purchase a group holds. */
export type ActivityRow = Transaction | BankGroupItem;

export const isGroupItem = (row: ActivityRow): row is BankGroupItem => "occurredOn" in row;

/** A group's purchase adds to no amount: Personal counts at most the person's share. */
export const activityDayRow = (row: ActivityRow): DayRow =>
  isGroupItem(row)
    ? { id: row.id, date: row.occurredOn, spentCents: 0, incomeCents: 0 }
    : personalDayRow(row);

const orderKey = (row: ActivityRow) =>
  isGroupItem(row)
    ? { id: row.id, date: row.occurredOn }
    : { id: row.id, date: row.occurredAt, createdAt: row.createdAt };

/** Newest first, as in Transactions. */
export const sortActivity = (rows: ActivityRow[]): ActivityRow[] =>
  [...rows].sort((a, b) => compareRecordOrder(orderKey(a), orderKey(b)));
