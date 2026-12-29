const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Postgres rejects a malformed id with an error, so check before querying. */
export const isUuid = (value: unknown): value is string =>
  typeof value === "string" && UUID.test(value);
