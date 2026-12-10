import Link from "next/link";

import PlanCheckoutButton from "@/components/PlanCheckoutButton";
import { PLANS, isPlanPurchasable } from "@/lib/billing";
import { FREE_LIMITS } from "@/lib/limits";

export const metadata = {
  title: "Membership",
  description: "Membership plans for wine enthusiasts and professionals.",
};

// Copy is data, prices are not: a plan only prints a price when this deployment
// can actually take the money for it.
const basePlans = [
  {
    id: "free",
    name: "Free",
    price: "£0",
    period: "",
    description: "Explore the world of wine with our editorial content and guides.",
    features: [
      "Articles and vintage reports",
      "Regional guides",
      "Wine of the week",
      "Basic search",
      `${FREE_LIMITS.savedWines} saved wines in your cellar`,
      `${FREE_LIMITS.notesPerMonth} tasting notes a month`,
      `${FREE_LIMITS.sommelierPerDay} AI sommelier questions a day`,
    ],
  },
  {
    id: "member",
    name: "Member",
    period: PLANS.member.period,
    description: "For enthusiasts who want deeper research and full tasting notes.",
    features: [
      "Everything in Free",
      "Unlimited cellar and tasting notes",
      "Unlimited AI sommelier questions",
      "Full tasting-note database",
      "Advanced wine search and filters",
      "Vintage quality charts",
      "Editorial studio access",
    ],
    featured: true,
    cta: "Become a member",
  },
  {
    id: "professional",
    name: "Professional",
    period: PLANS.professional.period,
    description: "For wine professionals, collectors and serious researchers.",
    features: [
      "Everything in Member",
      "Early access to new reviews",
      "Extended producer research",
      "Wine maps and encyclopedia",
      "Export and research tools",
      "Commercial use of selected reviews",
    ],
    cta: "Go professional",
  },
];

export default function MembershipPage() {
  const plans = basePlans.map((plan) => {
    if (plan.id === "free") {
      return { ...plan, price: "£0", purchasable: true, href: "/register", cta: "Get started" };
    }

    const purchasable = isPlanPurchasable(plan.id);
    return {
      ...plan,
      price: purchasable ? PLANS[plan.id].price : "Coming soon",
      purchasable,
    };
  });

  const anyPurchasable = plans.some((plan) => plan.id !== "free" && plan.purchasable);

  return (
    <main id="main">
      <section className="page-hero">
        <div className="container narrow">
          <span className="kicker">Membership</span>
          <h1>Go deeper into wine.</h1>
          <p>
            Join a community of wine lovers and professionals with access to
            independent tasting notes, vintage research and the tools to make
            sense of it all.
          </p>
        </div>
      </section>

      <section className="section-block container">
        <div className="plan-grid">
          {plans.map((plan) => (
            <article
              key={plan.id}
              className={`plan-card${plan.featured ? " featured" : ""}`}
            >
              {plan.featured ? <span className="plan-label">Most popular</span> : null}
              <div className="plan-name">{plan.name}</div>
              <div className={`plan-price${plan.purchasable ? "" : " pending"}`}>
                {plan.price}{" "}
                {plan.purchasable && plan.period ? <small>{plan.period}</small> : null}
              </div>
              <p className="plan-desc">{plan.description}</p>
              <ul className="plan-features">
                {plan.features.map((feature) => (
                  <li key={feature}>
                    <span>✓</span>
                    {feature}
                  </li>
                ))}
              </ul>

              {plan.id === "free" ? (
                <Link href="/register" className="plan-cta">
                  Get started
                </Link>
              ) : plan.purchasable ? (
                <PlanCheckoutButton plan={plan.id} label={plan.cta} />
              ) : (
                <Link href="/account" className="plan-cta">
                  START 14-DAY TRIAL
                </Link>
              )}
            </article>
          ))}
        </div>
      </section>

      <section className="cta-band">
        <div className="container cta-inner">
          <h2>{anyPurchasable ? "Not ready to subscribe?" : "Payments are not live yet"}</h2>
          <p>
            {anyPurchasable
              ? "Signed-in accounts can start a 14-day member trial from the account page — no card, no commitment. Subscriptions renew monthly and can be cancelled from the Stripe receipt at any time."
              : "Subscriptions are not switched on for this deployment, so no price is shown and nothing can be charged. Signed-in accounts can still start a 14-day member trial from the account page — once per account, no card."}
          </p>
          <Link href="/account" className="cta-button">
            Open my account
          </Link>
        </div>
      </section>

      <section className="cta-band">
        <div className="container cta-inner">
          <h2>Already a member?</h2>
          <p>Sign in to continue your research and access your saved wines.</p>
          <Link href="/login" className="cta-button">
            Login
          </Link>
        </div>
      </section>
    </main>
  );
}
