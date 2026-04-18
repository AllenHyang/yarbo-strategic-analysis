/**
 * Lightweight validation tests — no test framework required.
 * Run with: node __tests__/validate.mjs
 * Tests the pure validation logic extracted from the API route.
 */

import assert from "node:assert/strict";

// Replicate the validation logic from route.ts
function validateRequest({ query }) {
  if (!query || typeof query !== "string" || query.trim().length === 0) {
    return { error: "Query is required", status: 400 };
  }
  if (query.length > 2000) {
    return { error: "Query too long (max 2000 chars)", status: 400 };
  }
  return null;
}

function buildUserMessage({ query, context }) {
  return context
    ? `Company context: ${context}\n\nAnalysis question: ${query}`
    : `Analysis question: ${query}`;
}

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  ✓ ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ✗ ${name}`);
    console.error(`    ${err.message}`);
    failed++;
  }
}

console.log("Validation tests:");

test("returns error when query is missing", () => {
  const result = validateRequest({});
  assert.ok(result !== null);
  assert.equal(result.status, 400);
  assert.match(result.error, /required/i);
});

test("returns error when query is empty string", () => {
  const result = validateRequest({ query: "   " });
  assert.ok(result !== null);
  assert.equal(result.status, 400);
});

test("returns error when query exceeds 2000 chars", () => {
  const result = validateRequest({ query: "x".repeat(2001) });
  assert.ok(result !== null);
  assert.equal(result.status, 400);
  assert.match(result.error, /too long/i);
});

test("returns null (valid) for a normal query", () => {
  const result = validateRequest({ query: "Analyze the competitive landscape" });
  assert.equal(result, null);
});

test("returns null for query at max length boundary", () => {
  const result = validateRequest({ query: "x".repeat(2000) });
  assert.equal(result, null);
});

test("builds message without context", () => {
  const msg = buildUserMessage({ query: "What is the market size?", context: "" });
  assert.ok(msg.startsWith("Analysis question:"));
  assert.ok(!msg.includes("Company context:"));
});

test("builds message with context", () => {
  const msg = buildUserMessage({ query: "What is the market size?", context: "Yarbo makes robots" });
  assert.ok(msg.includes("Company context: Yarbo makes robots"));
  assert.ok(msg.includes("Analysis question: What is the market size?"));
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
