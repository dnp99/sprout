/** Twelve month names don't fit under a phone chart at a readable size. Past six
 * columns, name every second one, counting back so the newest is always named. */
export function showsPhoneMonthLabel(index: number, count: number): boolean {
  return count <= 6 || (count - 1 - index) % 2 === 0;
}
