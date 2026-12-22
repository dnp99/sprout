import { describe, expect, it } from "vitest";
import { initialAuthStep, SIGNUP_HREF } from "./entry";

describe("initialAuthStep", () => {
  it("opens sign-up from the landing page's link", () => {
    const url = new URL(SIGNUP_HREF, "https://example.com");
    expect(initialAuthStep(url.pathname, url.search)).toBe("signup");
  });
  it("defaults to log in, including for invitation returns", () => {
    expect(initialAuthStep("/login", "")).toBe("login");
    expect(initialAuthStep("/login", "?returnTo=%2Fgroups")).toBe("login");
    expect(initialAuthStep("/login", "?mode=other")).toBe("login");
  });
  it("ignores the query away from /login", () => {
    expect(initialAuthStep("/home", "?mode=signup")).toBe("login");
  });
});
