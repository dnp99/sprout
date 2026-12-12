#!/usr/bin/env node
/**
 * CLAUDE.md and AGENT.md are the same standing rules for different agents, so
 * they must stay byte-identical. Fails the lint run when they drift, so a rule
 * edited in one file can't silently go missing from the other.
 */
import { readFileSync } from "node:fs";

const [a, b] = ["AGENT.md", "CLAUDE.md"].map((file) => readFileSync(file, "utf8"));
if (a !== b) {
  console.error("✗ AGENT.md and CLAUDE.md differ. Edit one, then copy it over the other.");
  process.exit(1);
}
console.log("✓ AGENT.md and CLAUDE.md are identical");
