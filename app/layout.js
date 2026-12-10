import "./globals.css";
import "./member.css";

import {NextIntlClientProvider} from "next-intl";
import {getLocale, getMessages} from "next-intl/server";

import SiteHeader from "../components/SiteHeader";
import SiteFooter from "../components/SiteFooter";
import CookieBanner from "../components/CookieBanner";
import ServiceWorkerRegister from "../components/ServiceWorkerRegister";
import VitalsReporter from "../components/VitalsReporter";
import {AuthProvider} from "../components/AuthProvider";

export const metadata = {
  title: {
    default: "Vintage Searcher",
    template: "%s | Vintage Searcher",
  },
  description:
    "Wine vintages, regions, reviews and knowledge from around the world.",
  applicationName: "Vintage Searcher",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Vintage Searcher",
    statusBarStyle: "default",
  },
  icons: {
    icon: [
      { url: "/icons/icon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
  formatDetection: { telephone: false },
  alternates: {
    types: {
      "application/rss+xml": [
        { url: "/feed.xml", title: "Vintage Searcher" },
      ],
    },
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#840976",
};

export default async function RootLayout({ children }) {
  const locale = await getLocale();
  const messages = await getMessages();

  return (
    <html lang={locale} data-scroll-behavior="smooth">
      <body>
        <a className="skip-link" href="#main">
          Skip to content
        </a>

        <NextIntlClientProvider messages={messages}>
          <AuthProvider>
            <SiteHeader />

            {children}

            <SiteFooter />

            <CookieBanner />
            <ServiceWorkerRegister />
            <VitalsReporter />
          </AuthProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
