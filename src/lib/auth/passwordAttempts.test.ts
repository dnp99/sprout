import { expect, it } from "vitest";
import { attemptWait, MAX_ACCOUNT_ATTEMPTS, MAX_IP_ATTEMPTS } from "./passwordAttempts";
import { passwordErrorText, passwordRequestError } from "./passwordError";

const none = { pair: 0, ip: 0, account: 0, pairWait: null, ipWait: null, accountWait: null };

it("allows tries below every limit and waits for the longest one reached", () => {
  expect(attemptWait(none)).toBe(0);
  expect(attemptWait({ ...none, pair: 4, pairWait: 800, ip: 29, ipWait: 900 })).toBe(0);
  expect(attemptWait({ ...none, pair: 5, pairWait: 100.2 })).toBe(101);
  expect(attemptWait({ ...none, pair: 5, pairWait: 100, ip: MAX_IP_ATTEMPTS, ipWait: 300 })).toBe(
    300,
  );
  expect(attemptWait({ ...none, account: MAX_ACCOUNT_ATTEMPTS, accountWait: 7 })).toBe(7);
  // An attempt expiring this instant must not read as "no limit".
  expect(attemptWait({ ...none, pair: 5, pairWait: 0 })).toBe(1);
});

it("words the wait for the form and keeps other server errors", async () => {
  const text = async (status: number, body: unknown) =>
    passwordErrorText(
      await passwordRequestError(new Response(JSON.stringify(body), { status }), "Failed"),
      (minutes) => `wait ${minutes}`,
      "Failed",
    );
  expect(await text(429, { retryAfterSeconds: 61 })).toBe("wait 2");
  expect(await text(429, null)).toBe("wait 1");
  expect(await text(401, { error: "Wrong email or password." })).toBe("Wrong email or password.");
  expect(await text(500, {})).toBe("Failed");
});
