/**
 * Transactional email.
 *
 * Sending is optional by design: with no provider key the site keeps the
 * subscription on file and says so in the UI, instead of pretending a
 * confirmation went out. Resend is used over plain REST so no dependency is
 * added for a single POST.
 */

const RESEND_ENDPOINT = "https://api.resend.com/emails";

export function emailProviderConfig() {
  const apiKey = (process.env.RESEND_API_KEY || "").trim();
  const from = (process.env.EMAIL_FROM || "").trim();
  return { apiKey, from, configured: Boolean(apiKey && from) };
}

export function isEmailConfigured() {
  return emailProviderConfig().configured;
}

export async function sendEmail({ to, subject, html, text, replyTo }) {
  const { apiKey, from, configured } = emailProviderConfig();
  if (!configured) return { sent: false, reason: "not-configured" };

  const response = await fetch(RESEND_ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject,
      html,
      text,
      ...(replyTo ? { reply_to: replyTo } : {}),
    }),
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    return {
      sent: false,
      reason: "provider-error",
      status: response.status,
      detail: payload?.message || payload?.error || null,
    };
  }

  return { sent: true, id: payload?.id ?? null };
}

export function confirmEmail({ confirmUrl, unsubscribeUrl, locale = "en" }) {
  const zh = String(locale).startsWith("zh");
  const subject = zh
    ? "确认订阅 Vintage Searcher 周报"
    : "Confirm your Vintage Searcher digest";

  const text = zh
    ? [
        "还有一步：点击下面的链接确认订阅。",
        confirmUrl,
        "",
        "如果不是你本人操作，忽略这封邮件即可；没有确认的地址不会收到任何内容。",
        `随时退订：${unsubscribeUrl}`,
      ].join("\n")
    : [
        "One more step: confirm your subscription.",
        confirmUrl,
        "",
        "If this wasn't you, ignore this message — an unconfirmed address never receives anything.",
        `Unsubscribe any time: ${unsubscribeUrl}`,
      ].join("\n");

  const html = `<!doctype html>
<html><body style="margin:0;padding:24px;background:#f6f3ea;font-family:Georgia,serif;color:#242124">
  <div style="max-width:520px;margin:0 auto;background:#fff;padding:32px;border:1px solid #ded9cc">
    <p style="margin:0 0 8px;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#7d777d">Vintage Searcher</p>
    <h1 style="margin:0 0 16px;font-size:24px;line-height:1.25">${
      zh ? "确认你的订阅" : "Confirm your subscription"
    }</h1>
    <p style="margin:0 0 24px;font-size:15px;line-height:1.7">
      ${
        zh
          ? "还差一步。点击下面的按钮确认，我们才会把周报寄到这个地址。"
          : "One step left. Confirm below and the weekly digest will start arriving at this address."
      }
    </p>
    <p style="margin:0 0 28px">
      <a href="${confirmUrl}" style="display:inline-block;padding:12px 22px;background:#8b1e3f;color:#fff;text-decoration:none;font-family:Arial,sans-serif;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase">${
        zh ? "确认订阅" : "Confirm subscription"
      }</a>
    </p>
    <p style="margin:0;font-size:12px;line-height:1.7;color:#7d777d">
      ${
        zh
          ? "如果不是你本人操作，忽略这封邮件即可；未确认的地址不会收到任何内容。"
          : "If this wasn't you, ignore this message — an unconfirmed address never receives anything."
      }
    </p>
    <p style="margin:12px 0 0;font-size:12px;line-height:1.7;color:#7d777d">
      <a href="${unsubscribeUrl}" style="color:#8b1e3f">${
        zh ? "退订" : "Unsubscribe"
      }</a>
    </p>
  </div>
</body></html>`;

  return { subject, text, html };
}
