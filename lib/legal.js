/**
 * Legal copy.
 *
 * Written as a function so statements about money and data can track what the
 * deployment actually does — a policy that promises a payment flow the site does
 * not have is worse than no policy at all.
 *
 * @param {{ paymentsLive?: boolean, emailLive?: boolean, operator?: object }} options
 */

// A page that names a legal entity it does not have is worse than one that
// shows the gap. Unset values render as a bracketed placeholder so the missing
// detail is impossible to miss during a pre-launch review.
const PLACEHOLDER = (label) => `[${label} — not set]`;

export function operatorDetails(source = process.env) {
  const pick = (key) => (source[key] || "").trim();

  return {
    name: pick("NEXT_PUBLIC_OPERATOR_NAME") || PLACEHOLDER("legal entity"),
    address: pick("NEXT_PUBLIC_OPERATOR_ADDRESS") || PLACEHOLDER("registered address"),
    email: pick("NEXT_PUBLIC_OPERATOR_EMAIL") || PLACEHOLDER("contact email"),
    jurisdiction:
      pick("NEXT_PUBLIC_OPERATOR_JURISDICTION") || PLACEHOLDER("governing law"),
    complete: Boolean(
      pick("NEXT_PUBLIC_OPERATOR_NAME") &&
        pick("NEXT_PUBLIC_OPERATOR_EMAIL") &&
        pick("NEXT_PUBLIC_OPERATOR_JURISDICTION"),
    ),
  };
}

export const legalPages = (options = {}) => {
  const paymentsLive = Boolean(options.paymentsLive);
  const emailLive = Boolean(options.emailLive);
  const op = options.operator || operatorDetails();

  return {
  privacy: {
    kicker: "Privacy",
    title: "What we store, and why",
    intro:
      "Vintage Searcher keeps the minimum needed to run an account-based wine diary. There is no advertising network and no third-party analytics script on this site.",
    sections: [
      {
        heading: "Who is responsible for your data",
        body: `This site is operated by ${op.name}, ${op.address}. For data protection purposes that operator is the controller of the account data described below. Requests about your data go to ${op.email}.`,
      },
      {
        heading: "If you create an account",
        body: "Your email address and a session token are held by our authentication provider. Passwords are hashed by that provider — we never see or store them. Your display name and membership tier live in a profile record.",
      },
      {
        heading: "Your cellar and tasting notes",
        body: "Saved wines and tasting notes are stored in our cloud database and are readable only by you. Notes you publish on a wine page become publicly visible under your display name, and you can delete them at any time from My Notes.",
      },
      {
        heading: "The AI sommelier",
        body: "Questions sent to the sommelier are answered by a language model running on the local machine that serves this deployment. They are not forwarded to a third-party AI provider and are not written to the database.",
      },
      {
        heading: "Email digest",
        body: emailLive
          ? "If you subscribe, we store your address plus the locale you subscribed in, and send one confirmation email. Nothing else is mailed until you click that link. Every digest carries a one-click unsubscribe link, and unsubscribing keeps a single row recording that the address opted out so it is not mailed again."
          : "If you subscribe, we store your address plus the locale you subscribed in, in a pending state. No confirmation mail is sent yet because this deployment has no email provider connected, so no address on the list has been mailed.",
      },
      {
        heading: "Payments and card data",
        body: paymentsLive
          ? "Subscriptions are charged by Stripe. Card numbers never reach our servers: the checkout page is hosted by Stripe, and we receive only a customer reference, a subscription status and the fact that a payment succeeded."
          : "No payment is taken on this site and no card field exists, so no card data can be stored. Paid tiers are not available here yet.",
      },
      {
        heading: "Getting your data out, and getting it deleted",
        body: "Your account area has two buttons: one downloads everything this account owns as JSON, the other erases your cellar, tasting notes, profile and drafts immediately. Published pieces stay online without any link to you. The sign-in credential itself is held by the authentication provider and cannot be removed from the browser — ask us and we complete that step.",
      },
      {
        heading: "How long we keep things",
        body: "Account data stays until you delete it. Deleting your account erases your cellar, notes, drafts and profile in the same request; the published pieces you wrote remain, with no link back to you. Operational logs are kept for a short window and hold request metadata rather than content. Opt-out records for the email digest are kept so an address is not mailed again.",
      },
      {
        heading: "Your rights",
        body: `You can ask for a copy of your data, correction of it, deletion of it, or a machine-readable export, and you can object to a processing activity. Write to ${op.email} and we answer within 30 days. If you believe your data has been handled badly you may complain to the data protection authority where you live or where the operator is established.`,
      },
      {
        heading: "Changes to this policy",
        body: "If what the site stores or who it shares with changes, this page changes with it and the update date below moves. Material changes are announced on the site before they take effect.",
      },
    ],
  },
  cookies: {
    kicker: "Cookies",
    title: "The small amount of state we keep",
    intro:
      "This site avoids tracking cookies. What it does store falls into three buckets, all of them needed to make the site work.",
    sections: [
      {
        heading: "Language preference",
        body: "A single NEXT_LOCALE cookie remembers which of the six languages you picked. It expires after a year and contains only a language code such as en or zh.",
      },
      {
        heading: "Sign-in session",
        body: "When you log in, the authentication provider stores a session token so you stay logged in across page loads. Signing out clears it.",
      },
      {
        heading: "Your cookie choice",
        body: "The banner stores one localStorage key, vs-cookie-consent, holding either accepted or declined. It is read on every load so the banner never reappears, and clearing site data resets it.",
      },
      {
        heading: "Offline cache",
        body: "The service worker keeps copies of pages and assets you have visited so the site opens without a connection. This is stored in the browser's Cache API, not in a cookie, and clears when you clear site data.",
      },
      {
        heading: "No advertising identifiers",
        body: "There are no pixels, no cross-site identifiers and no fingerprinting. Measurement is first-party only: a page-view timing ping to this site's own endpoint, with no identifier attached.",
      },
      {
        heading: "What accepting actually changes",
        body: "Only whether the banner is shown again. Nothing on this site is gated behind consent, because there is no optional tracker to switch on: with the banner accepted or declined, the same first-party-only behaviour applies. Declining is a valid choice and costs you no functionality.",
      },
      {
        heading: "Questions",
        body: `Cookie and privacy questions go to ${op.email}, or read the privacy page for the full picture of what is stored.`,
      },
    ],
  },
  terms: {
    kicker: "Terms",
    title: "Using this site",
    intro:
      "Vintage Searcher is an independent wine reference. By using it you accept the points below; they are written to be readable rather than legalistic.",
    sections: [
      {
        heading: "Independence",
        body: "Vintage Searcher is not affiliated with, endorsed by, or connected to any other wine publication, critic or merchant. Producers' and merchants' names appear for identification only. Our scores come from our own panel and are labelled with the VS scale.",
      },
      {
        heading: "Editorial content",
        body: "Tasting notes and scores are opinion, not fact. Scores use a 100-point scale (VS score) applied consistently across the site. Where data comes from the WineAPI service it is labelled as such; otherwise it comes from our curated dataset, whose sources are listed on the data sources page.",
      },
      {
        heading: "Not advice",
        body: "Nothing here is financial, medical or purchasing advice. Drink responsibly and follow the law where you live.",
      },
      {
        heading: "Your account",
        body: "Keep your credentials to yourself. Free accounts have limits on cellar size, monthly notes and daily sommelier questions; those limits are shown in your account area.",
      },
      {
        heading: "Membership",
        body: paymentsLive
          ? "Paid membership is billed monthly by Stripe at the price shown at checkout. Subscriptions renew automatically until cancelled, and cancelling stops the next renewal while access continues to the end of the paid period. The 14-day trial is promotional and can be started once per account; it does not convert into a paid subscription on its own."
          : "Membership has no payment step on this deployment: prices are not shown and nothing can be charged. Only the 14-day trial is available, it can be started once per account, and it does not renew or convert into a paid plan.",
      },
      {
        heading: "Acceptable use",
        body: "Do not scrape the site at volume, resell its data, or use the AI assistant to generate content for spam. Rate limits apply to the public APIs.",
      },
      {
        heading: "Age, alcohol and health",
        body: "This site is about wine, so it is intended for people of legal drinking age where they live — 18 or older in most jurisdictions. It does not sell alcohol and cannot ship it. Nothing here is medical advice: if you are pregnant, taking medication or in recovery, ask a clinician rather than a website.",
      },
      {
        heading: "What you submit, and moderation",
        body: "You keep the rights to what you write. By submitting an article or publishing a tasting note you give this site a non-exclusive licence to display it, and you confirm it is yours to submit. Articles from non-editors enter a review queue: an editor reads them before they appear publicly and may decline without giving a reason. Notes and articles that are unlawful, abusive, spam or a personal attack on a named person are removed, and repeat submissions can cost you the publishing privilege.",
      },
      {
        heading: "Availability and liability",
        body: "The site is provided as it is. Scores and notes are opinions and can be wrong; data feeds can be incomplete; the AI sommelier can misremember a producer or a vintage and must not be treated as an authority. To the extent the law allows, the operator is not liable for indirect losses from relying on the content, and nothing here limits liability that cannot lawfully be limited.",
      },
      paymentsLive
        ? {
            heading: "Refunds and cancellation",
            body: "Cancel from the membership page at any time: access continues to the end of the period already paid for and the next renewal is stopped. Because billing is monthly and the first 14 days are a free trial, a month already started is not refunded as a matter of course — but if you were charged after cancelling, or a charge is duplicated, write to the contact address below and it is refunded in full. Statutory rights for consumers, including any right of withdrawal that applies where you live, are unaffected.",
          }
        : {
            heading: "Refunds and cancellation",
            body: "No charge can be made on this deployment, so there is nothing to refund. When payment is enabled this page will state the cancellation and refund terms before any money is taken.",
          },
      {
        heading: "Governing law",
        body: `These terms are governed by the law of ${op.jurisdiction}, and disputes go to the courts of that jurisdiction. If you are a consumer, this does not remove the protection of the mandatory consumer law of the country you live in.`,
      },
      {
        heading: "Changes to these terms",
        body: "These terms change when the product does. The date at the bottom of the page shows the current version, and a change that affects what you pay or what you may submit is announced on the site in advance.",
      },
      {
        heading: "Who to contact",
        body: `The site is operated by ${op.name}, ${op.address}. Write to ${op.email} for anything in these terms, including a complaint about content or an account.`,
      },
    ],
  },
  };

};
