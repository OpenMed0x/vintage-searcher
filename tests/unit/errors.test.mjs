import assert from "node:assert/strict";
import { test } from "node:test";

process.env.RSI_OFFLINE = "1";

const { fingerprintError, errorStoreConfigured, recordError } = await import("../../lib/error-store.js");

// Grouping is the whole value of the error log: fifty rows for one bug is the
// same as no rows. These cases pin the normalisation, not the hash.

test("the same failure maps to one fingerprint regardless of ids and paths", () => {
  const a = fingerprintError({
    name: "TypeError",
    message: "Cannot read properties of undefined (reading 'price') at /wines/12345?ref=abc",
  });
  const b = fingerprintError({
    name: "TypeError",
    message: "Cannot read properties of undefined (reading 'price') at /wines/99999",
  });
  assert.equal(a, b);
});

test("request ids, hex addresses and uuids do not split a group", () => {
  const base = fingerprintError({ name: "Error", message: "request failed 3f9a1c2b-1111-2222-3333-444455556666" });
  const other = fingerprintError({ name: "Error", message: "request failed 7c1d2e3f-aaaa-bbbb-cccc-ddddeeeeffff" });
  assert.equal(base, other);

  const hex = fingerprintError({ name: "Error", message: "read at 0xdeadbeef failed" });
  const hex2 = fingerprintError({ name: "Error", message: "read at 0x12345678 failed" });
  assert.equal(hex, hex2);
});

test("different errors stay different", () => {
  const a = fingerprintError({ name: "TypeError", message: "undefined is not a function" });
  const b = fingerprintError({ name: "RangeError", message: "undefined is not a function" });
  const c = fingerprintError({ name: "TypeError", message: "network request timed out" });
  assert.notEqual(a, b);
  assert.notEqual(a, c);
});

test("the fingerprint is a fixed-width opaque token", () => {
  const value = fingerprintError({ name: "", message: "" });
  assert.match(value, /^[0-9a-f]{32}$/);
  assert.ok(!value.includes("cannot"), "the fingerprint must not leak the message");
});

test("recording degrades to a no-op without the secret", async () => {
  const previous = process.env.RSI_ADMIN_SECRET;
  delete process.env.RSI_ADMIN_SECRET;

  assert.equal(errorStoreConfigured(), false);
  assert.deepEqual(await recordError({ name: "Error", message: "boom" }), {
    stored: false,
    reason: "not-configured",
  });

  if (previous !== undefined) process.env.RSI_ADMIN_SECRET = previous;
});

test("an empty message is never written", async () => {
  process.env.RSI_ADMIN_SECRET = "test-secret-not-used";
  const result = await recordError({ name: "Error", message: "   " });
  assert.equal(result.stored, false);
  assert.equal(result.reason, "empty");
});
