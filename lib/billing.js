/**
 * Billing glue for the membership subscriptions.
 *
 * Deliberately dependency-free: Stripe's REST API is two POSTs, and the webhook
 * signature is an HMAC-SHA256. Adding the official SDK would ship a large
 * dependency for a handful of calls, and every part of it would still need to be
 * understood before it is pointed at real money.
 *
 * Server-only. Never import this from a client component — it reads secrets.
 */

import crypto from "node:crypto";

const STRIPE_API = "https://api.stripe.com/v1";

export const PLANS = {
  member: {
    id: "member",
    label: "Member",
    price: "£9.99",
    period: "/ month",
    months: 1,
  },
  professional: {
    id: "professional",
    label: "Professional",
    price: "£24.99",
    period: "/ month",
    months: 1,
  },
};

/**
 * Billing is "configured" only when every secret is present. Until then the site
 * must not show a price it cannot charge — a displayed price with no checkout is
 * a consumer-law problem, not a design choice.
 */
export function billingConfig() {
  const secretKey = (process.env.STRIPE_SECRET_KEY || "").trim();
  const webhookSecret = (process.env.STRIPE_WEBHOOK_SECRET || "").trim();
  const dbSecret = (process.env.BILLING_DB_SECRET || "").trim();
  const prices = {
    member: (process.env.STRIPE_PRICE_MEMBER || "").trim(),
    professional: (process.env.STRIPE_PRICE_PROFESSIONAL || "").trim(),
  };

  const configured = Boolean(
    secretKey && webhookSecret && dbSecret && prices.member,
  );

  return { secretKey, webhookSecret, dbSecret, prices, configured };
}

export function isPlanPurchasable(planId) {
  const cfg = billingConfig();
  return Boolean(cfg.configured && cfg.prices[planId]);
}

export async function createCheckoutSession({ plan, ownerId, email, origin }) {
  const cfg = billingConfig();
  if (!cfg.configured) {
    throw new Error("Billing is not configured on this deployment");
  }

  const price = cfg.prices[plan];
  if (!price) throw new Error(`No price configured for plan "${plan}"`);
  if (!ownerId) throw new Error("Missing account reference");

  const body = new URLSearchParams({
    mode: "subscription",
    "line_items[0][price]": price,
    "line_items[0][quantity]": "1",
    success_url: `${origin}/account?checkout=success`,
    cancel_url: `${origin}/membership?checkout=cancelled`,
    client_reference_id: ownerId,
    "metadata[owner_id]": ownerId,
    "subscription_data[metadata][owner_id]": ownerId,
    allow_promotion_codes: "true",
  });
  if (email) body.set("customer_email", email);

  const response = await fetch(`${STRIPE_API}/checkout/sessions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${cfg.secretKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      payload?.error?.message || `Stripe checkout failed (${response.status})`;
    throw new Error(message);
  }

  return { id: payload.id, url: payload.url };
}

/**
 * Stripe signs `"{timestamp}.{raw body}"` and sends `t=...,v1=...`. Comparing
 * with a plain string equality leaks timing information, so the comparison goes
 * through timingSafeEqual, and the timestamp is checked to reject replays.
 */
export function verifyStripeSignature(
  rawBody,
  signatureHeader,
  secret,
  toleranceSeconds = 300,
) {
  if (!rawBody || !signatureHeader || !secret) return false;

  const parts = signatureHeader.split(",").map((part) => part.trim());
  const timestamp = parts.find((part) => part.startsWith("t="))?.slice(2);
  const signatures = parts
    .filter((part) => part.startsWith("v1="))
    .map((part) => part.slice(3));

  if (!timestamp || signatures.length === 0) return false;

  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody}`)
    .digest("hex");

  const matches = signatures.some((candidate) => {
    const a = Buffer.from(candidate, "utf8");
    const b = Buffer.from(expected, "utf8");
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  });
  if (!matches) return false;

  const age = Math.abs(Date.now() / 1000 - Number(timestamp));
  return Number.isFinite(age) && age <= toleranceSeconds;
}

// One paid period plus a short grace window, so a delayed renewal webhook never
// briefly locks a paying member out.
const GRANT_DAYS = 32;

const GRANTING_EVENTS = new Set([
  "checkout.session.completed",
  "invoice.paid",
  "invoice.payment_succeeded",
  "customer.subscription.created",
  "customer.subscription.updated",
]);

/**
 * Turns a Stripe event into "who gets how many days". Returns null for events we
 * deliberately ignore (cancellations, failures, partial updates) — those must not
 * silently extend access.
 */
export function resolveGrant(event) {
  if (!event || typeof event !== "object") return null;
  if (!GRANTING_EVENTS.has(event.type)) return null;

  const object = event.data?.object ?? {};
  const ownerId =
    object.client_reference_id ||
    object.metadata?.owner_id ||
    object.subscription_details?.metadata?.owner_id ||
    null;

  if (!ownerId) return null;

  // An inactive subscription object (e.g. unpaid) must not grant access.
  if (
    object.status &&
    !["active", "trialing", "complete", "paid"].includes(object.status)
  ) {
    return null;
  }

  return { ownerId, days: GRANT_DAYS };
}
