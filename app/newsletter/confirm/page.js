import { Suspense } from "react";

import NewsletterConfirm from "../../../components/NewsletterConfirm";

export const metadata = {
  title: "Confirm subscription",
  description: "Confirm your Vintage Searcher digest subscription.",
  robots: { index: false, follow: false },
};

export default function NewsletterConfirmPage() {
  return (
    <Suspense fallback={null}>
      <NewsletterConfirm mode="confirm" />
    </Suspense>
  );
}
