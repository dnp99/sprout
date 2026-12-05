/** Saved filters can predate date validation. Only render valid calendar dates. */
export function validSearchDate(value: string): string {
  if (!/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(value)) return "";
  const date = new Date(`${value}T12:00:00Z`);
  return isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : "";
}
