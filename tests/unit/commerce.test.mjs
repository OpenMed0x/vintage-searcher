import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { test } from "node:test";

import {
  billingConfig,
  isPlanPurchasable,
  resolveGrant,
  verifyStripeSignature,
} from "../../lib/billing.js";
import { hasScore, scoreOutOf100 } from "../../lib/display.js";
import { normaliseRecord, parseCsv } from "../../scripts/import-wines.mjs";

/* ------------------------------- signatures ------------------------------- */

function sign(payload, secret, timestamp = Math.floor(Date.now() / 1000)) {
  const digest = createHmac("sha256", secret).update(`${timestamp}.${payload}`).digest("hex");
  return `t=${timestamp},v1=${digest}`;
}

test("accepts a signature produced with the shared secret", () => {
  const payload = '{"id":"evt_1"}';
  const header = sign(payload, "whsec_test");
  assert.equal(verifyStripeSignature(payload, header, "whsec_test"), true);
});

test("rejects a signature made with a different secret", () => {
  const payload = '{"id":"evt_1"}';
  const header = sign(payload, "whsec_other");
  assert.equal(verifyStripeSignature(payload, header, "whsec_test"), false);
});

test("rejects a tampered body even when the header is untouched", () => {
  const payload = '{"id":"evt_1"}';
  const header = sign(payload, "whsec_test");
  assert.equal(
    verifyStripeSignature('{"id":"evt_2"}', header, "whsec_test"),
    false,
  );
});

test("rejects a replayed signature outside the tolerance window", () => {
  const payload = '{"id":"evt_1"}';
  const old = Math.floor(Date.now() / 1000) - 3600;
  const header = sign(payload, "whsec_test", old);
  assert.equal(verifyStripeSignature(payload, header, "whsec_test"), false);
});

test("rejects malformed or missing signature headers", () => {
  const payload = "{}";
  assert.equal(verifyStripeSignature(payload, null, "whsec_test"), false);
  assert.equal(verifyStripeSignature(payload, "v1=deadbeef", "whsec_test"), false);
  assert.equal(verifyStripeSignature(payload, sign(payload, ""), ""), false);
});

/* --------------------------------- grants --------------------------------- */

test("a completed checkout grants a month to the referenced account", () => {
  const grant = resolveGrant({
    type: "checkout.session.completed",
    data: { object: { client_reference_id: "user_123" } },
  });
  assert.deepEqual(grant, { ownerId: "user_123", days: 32 });
});

test("an inactive subscription must not extend access", () => {
  assert.equal(
    resolveGrant({
      type: "customer.subscription.updated",
      data: {
        object: { status: "past_due", metadata: { owner_id: "user_123" } },
      },
    }),
    null,
  );
});

test("events without an account reference are ignored", () => {
  assert.equal(
    resolveGrant({ type: "invoice.paid", data: { object: { id: "in_1" } } }),
    null,
  );
});

test("cancellation events do not grant time", () => {
  assert.equal(
    resolveGrant({
      type: "customer.subscription.deleted",
      data: { object: { metadata: { owner_id: "user_123" } } },
    }),
    null,
  );
});

/* -------------------------------- config ---------------------------------- */

test("billing reports itself unconfigured without every secret", () => {
  const before = {
    key: process.env.STRIPE_SECRET_KEY,
    hook: process.env.STRIPE_WEBHOOK_SECRET,
    db: process.env.BILLING_DB_SECRET,
    price: process.env.STRIPE_PRICE_MEMBER,
  };

  delete process.env.STRIPE_SECRET_KEY;
  delete process.env.STRIPE_WEBHOOK_SECRET;
  delete process.env.BILLING_DB_SECRET;
  delete process.env.STRIPE_PRICE_MEMBER;

  assert.equal(billingConfig().configured, false);
  assert.equal(isPlanPurchasable("member"), false);

  Object.entries({
    key: "STRIPE_SECRET_KEY",
    hook: "STRIPE_WEBHOOK_SECRET",
    db: "BILLING_DB_SECRET",
    price: "STRIPE_PRICE_MEMBER",
  }).forEach(([key, name]) => {
    if (before[key]) process.env[name] = before[key];
  });
});

test("a plan without a price is not purchasable", () => {
  const before = process.env.STRIPE_PRICE_PROFESSIONAL;
  delete process.env.STRIPE_PRICE_PROFESSIONAL;
  assert.equal(isPlanPurchasable("professional"), false);
  if (before) process.env.STRIPE_PRICE_PROFESSIONAL = before;
});

/* ------------------------------- 100-point -------------------------------- */

test("a 20-point score is published on the 100-point scale", () => {
  assert.equal(scoreOutOf100({ score: 17.5 }), 88);
  assert.equal(scoreOutOf100({ score: 20 }), 100);
});

test("a native 100-point score wins over the converted one", () => {
  assert.equal(scoreOutOf100({ score: 18, score100: 96 }), 96);
});

test("missing or nonsensical scores produce nothing to print", () => {
  assert.equal(scoreOutOf100({}), null);
  assert.equal(scoreOutOf100({ score: 0 }), null);
  assert.equal(hasScore({ score: null }), false);
});

/* -------------------------------- import ---------------------------------- */

test("CSV parsing keeps commas and quotes inside fields", () => {
  const rows = parseCsv(
    'name,winery\n"Reserve Cabernet, Estate",Test Winery\n"He said ""hi""",Other\n',
  );
  assert.equal(rows.length, 2);
  assert.equal(rows[0].name, "Reserve Cabernet, Estate");
  assert.equal(rows[1].name, 'He said "hi"');
  assert.equal(rows[1].winery, "Other");
});

test("imported records are normalised onto the site's shape", () => {
  const result = normaliseRecord(
    {
      name: "Grand Cru",
      winery: "Domaine Test",
      country: "France",
      region: "Burgundy",
      vintage: "2019",
      type: "red",
      grapes: "Pinot Noir;Chardonnay",
      score100: "95",
    },
    { source: "Fixture", licence: "Test only" },
  );

  assert.equal(result.ok, true);
  assert.equal(result.wine.id, "domaine-test-grand-cru-2019");
  assert.deepEqual(result.wine.grapes, ["Pinot Noir", "Chardonnay"]);
  assert.equal(result.wine.score100, 95);
  assert.equal(result.wine.score, 19);
  assert.equal(result.wine.sourceLicence, "Test only");
});

test("records without a required field are rejected with a reason", () => {
  const result = normaliseRecord(
    { name: "X", winery: "Y", country: "Z", type: "red" },
    { source: "Fixture", licence: "Test only" },
  );
  assert.equal(result.ok, false);
  assert.match(result.reason, /missing region/);
});

test("non-https images and impossible scores are rejected", () => {
  const base = {
    name: "X",
    winery: "Y",
    country: "Z",
    region: "R",
    type: "red",
    vintage: "2018",
  };
  assert.equal(
    normaliseRecord({ ...base, image: "http://insecure/x.jpg" }, { source: "s", licence: "l" }).ok,
    false,
  );
  assert.equal(
    normaliseRecord({ ...base, score100: "140" }, { source: "s", licence: "l" }).ok,
    false,
  );
});
