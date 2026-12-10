import { Suspense } from "react";

import NewsletterConfirm from "../../../components/NewsletterConfirm";

export const metadata = {
  title: "Unsubscribe",
  description: "Stop receiving the Vintage Searcher digest.",
  robots: { index: false, follow: false },
};

export default function NewsletterUnsubscribePage() {
  return (
    <Suspense fallback={null}>
      <NewsletterConfirm mode="unsubscribe" />
    </Suspense>
  );
}
