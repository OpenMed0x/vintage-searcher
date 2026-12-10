import { confirmEmail, isEmailConfigured, sendEmail } from "@/lib/email";
import { clientKey, rateLimitRequest, tooManyRequests } from "@/lib/rate-limit";
import { cloud } from "@/lib/cloud";
import { reportError } from "@/lib/monitor";

export const dynamic = "force-dynamic";

const LIMIT = 5;
const WINDOW_MS = 10 * 60_000;

function siteOrigin(request) {
  return (
    (process.env.PUBLIC_SITE_URL || "").trim().replace(/\/$/, "") ||
    request.headers.get("origin") ||
    new URL(request.url).origin
  );
}

/**
 * Double opt-in subscription.
 *
 * The address is stored as `pending` with a single-use token; nothing is ever
 * mailed until that token is clicked. The database enforces the pending state,
 * so a client cannot POST itself into a confirmed subscriber.
 */
export async function POST(request) {
  const limit = await rateLimitRequest(clientKey(request, "subscribe"), LIMIT, WINDOW_MS);
  if (!limit.ok) return tooManyRequests(limit.retryAfter);

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const email = typeof body?.email === "string" ? body.email.trim() : "";
  const locale = typeof body?.locale === "string" ? body.locale.slice(0, 5) : "en";
  const source = typeof body?.source === "string" ? body.source.slice(0, 20) : "footer";

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return Response.json({ error: "邮箱格式好像不对。" }, { status: 400 });
  }

  try {
    const { data, error } = await cloud.database.rpc("request_subscription", {
      p_email: email,
      p_locale: locale,
      p_source: source,
    });
    if (error) throw error;

    const status = data?.status ?? "pending";

    if (status === "confirmed") {
      return Response.json({ status, emailSent: false });
    }
    if (status === "unsubscribed") {
      return Response.json({ status, emailSent: false });
    }

    const token = data?.token;
    if (!token) throw new Error("Subscription token missing");

    if (!isEmailConfigured()) {
      // Honest failure: the address is on file, but no confirmation can leave.
      return Response.json({ status: "pending", emailSent: false, emailConfigured: false });
    }

    const origin = siteOrigin(request);
    const confirmUrl = `${origin}/newsletter/confirm?token=${encodeURIComponent(token)}`;
    const unsubscribeUrl = `${origin}/newsletter/unsubscribe?token=${encodeURIComponent(token)}`;
    const message = confirmEmail({ confirmUrl, unsubscribeUrl, locale });

    const sent = await sendEmail({
      to: email,
      subject: message.subject,
      html: message.html,
      text: message.text,
    });

    if (!sent.sent) {
      await reportError(new Error("confirmation email failed"), {
        scope: "subscribe",
        reason: sent.reason,
        providerStatus: sent.status,
      });
    }

    return Response.json({
      status: "pending",
      emailSent: Boolean(sent.sent),
      emailConfigured: true,
    });
  } catch (error) {
    await reportError(error, { scope: "subscribe" });
    return Response.json(
      { error: "订阅没有成功，请稍后再试。" },
      { status: 500 },
    );
  }
}
