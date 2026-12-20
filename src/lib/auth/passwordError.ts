/** Client side of the password limits: carries the wait so each screen can say it
 *  in the user's language instead of showing the server's English text. */
export class TooManyAttemptsError extends Error {
  constructor(readonly minutes: number) {
    super("Too many wrong passwords.");
  }
}

/** Turn a failed password request into the error its form should show. */
export async function passwordRequestError(res: Response, fallback: string): Promise<Error> {
  const body = (await res.json().catch(() => null)) as {
    error?: string;
    retryAfterSeconds?: number;
  } | null;
  if (res.status === 429)
    return new TooManyAttemptsError(Math.max(1, Math.ceil((body?.retryAfterSeconds ?? 60) / 60)));
  return new Error(body?.error ?? fallback);
}

/** The text for a caught error; `tooMany` supplies the translated wait message. */
export function passwordErrorText(
  error: unknown,
  tooMany: (minutes: number) => string,
  fallback: string,
): string {
  if (error instanceof TooManyAttemptsError) return tooMany(error.minutes);
  return error instanceof Error ? error.message : fallback;
}
