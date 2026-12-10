import { legalPages, operatorDetails } from "@/lib/legal";
import { billingConfig } from "@/lib/billing";
import { isEmailConfigured } from "@/lib/email";

const LEGAL_UPDATED = "December 2026";

// Server component: the policy text depends on what this deployment actually
// does (payments? email delivery?) and on the operator details published in the
// environment, so it reads configuration at render time.
export default function LegalPage({ slug }) {
  const operator = operatorDetails();
  const doc = legalPages({
    paymentsLive: billingConfig().configured,
    emailLive: isEmailConfigured(),
    operator,
  })[slug];

  if (!doc) return null;

  return (
    <main id="main">
      <section className="page-hero">
        <div className="container narrow">
          <span className="kicker">{doc.kicker}</span>
          <h1>{doc.title}</h1>
          <p>{doc.intro}</p>
        </div>
      </section>

      <section className="container narrow legal-page">
        {!operator.complete ? (
          <p className="legal-warning">
            Operator details are not configured. Set NEXT_PUBLIC_OPERATOR_NAME,
            NEXT_PUBLIC_OPERATOR_ADDRESS, NEXT_PUBLIC_OPERATOR_EMAIL and
            NEXT_PUBLIC_OPERATOR_JURISDICTION before taking payment or
            publishing this page.
          </p>
        ) : null}

        {doc.sections.map((section) => (
          <section key={section.heading} className="legal-section">
            <h2>{section.heading}</h2>
            <p>{section.body}</p>
          </section>
        ))}

        <p className="legal-updated">
          Last updated {LEGAL_UPDATED}. Questions about this page go to{" "}
          {operator.email}.
        </p>
      </section>
    </main>
  );
}
