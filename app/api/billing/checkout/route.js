import { billingConfig, createCheckoutSession, isPlanPurchasable } from "@/lib/billing";
import { clientKey, rateLimitRequest, tooManyRequests } from "@/lib/rate-limit";
import { reportError } from "@/lib/monitor";

export const dynamic = "force-dynamic";

// One checkout attempt per minute per IP is plenty; card testing and accidental
// double clicks both stop here.
const LIMIT = 6;
const WINDOW_MS = 60_000;

export async function POST(request) {
  const limit = await rateLimitRequest(clientKey(request, "billing-checkout"), LIMIT, WINDOW_MS);
  if (!limit.ok) return tooManyRequests(limit.retryAfter);

  if (!billingConfig().configured) {
    return Response.json(
      { error: "Payments are not enabled on this deployment yet." },
      { status: 503 },
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const plan = typeof body?.plan === "string" ? body.plan : "";
  const ownerId = typeof body?.ownerId === "string" ? body.ownerId.trim() : "";
  const email = typeof body?.email === "string" ? body.email.trim() : "";

  if (!plan || !isPlanPurchasable(plan)) {
    return Response.json({ error: "Unknown plan." }, { status: 400 });
  }
  // The account id is the only thing tying the payment to a member, so it has to
  // look like one; Stripe will echo it back through the webhook.
  if (!/^[A-Za-z0-9_-]{6,64}$/.test(ownerId)) {
    return Response.json({ error: "Sign in before subscribing." }, { status: 401 });
  }

  const origin =
    request.headers.get("origin") ||
    process.env.PUBLIC_SITE_URL ||
    new URL(request.url).origin;

  try {
    const session = await createCheckoutSession({ plan, ownerId, email, origin });
    return Response.json({ url: session.url, id: session.id });
  } catch (error) {
    await reportError(error, { scope: "billing.checkout", plan });
    return Response.json(
      { error: "Could not start checkout. Please try again." },
      { status: 502 },
    );
  }
}
