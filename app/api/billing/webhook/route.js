import { billingConfig, resolveGrant, verifyStripeSignature } from "@/lib/billing";
import { cloud } from "@/lib/cloud";
import { reportError } from "@/lib/monitor";

export const dynamic = "force-dynamic";

/**
 * Stripe webhook. Three things must hold before a membership is extended:
 *   1. the signature matches the raw body (so the request really came from
 *      Stripe and has not been replayed),
 *   2. the event carries an account reference granted by a paid event,
 *   3. the database has not already applied this event id.
 *
 * Step 3 lives inside apply_billing_event() so it is atomic with the grant — a
 * webhook retried by Stripe can never double-charge a member's expiry.
 */
export async function POST(request) {
  const cfg = billingConfig();
  if (!cfg.configured) {
    return Response.json({ error: "Billing is not configured." }, { status: 503 });
  }

  // The signature covers the exact bytes Stripe sent, so read text(), not json().
  const rawBody = await request.text();
  const signature = request.headers.get("stripe-signature");

  if (!verifyStripeSignature(rawBody, signature, cfg.webhookSecret)) {
    return Response.json({ error: "Invalid signature." }, { status: 400 });
  }

  let event;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return Response.json({ error: "Invalid payload." }, { status: 400 });
  }

  const grant = resolveGrant(event);

  try {
    const { data, error } = await cloud.database.rpc("apply_billing_event", {
      p_event_id: String(event.id),
      p_event_type: String(event.type || "unknown"),
      p_owner_id: grant?.ownerId ?? null,
      p_days: grant?.days ?? 0,
      p_secret: cfg.dbSecret,
      p_payload: {
        type: event.type,
        created: event.created ?? null,
        livemode: Boolean(event.livemode),
      },
    });

    if (error) throw error;

    return Response.json({ received: true, applied: data ?? "ok" });
  } catch (error) {
    await reportError(error, {
      scope: "billing.webhook",
      eventType: event?.type,
      eventId: event?.id,
    });
    // A 500 makes Stripe retry — correct here, since the grant did not land.
    return Response.json({ error: "Could not apply event." }, { status: 500 });
  }
}
