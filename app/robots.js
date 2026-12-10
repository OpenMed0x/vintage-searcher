const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

// Member-only and staff-only surfaces. Everything here either needs a session
// or is an editorial tool, so it should never show up in search results.
const PRIVATE_ROUTES = [
  "/api/",
  "/account",
  "/login",
  "/register",
  "/forgot-password",
  "/saved",
  "/notes",
  "/offline",
  "/studio",
  "/studio/",
  "/newsletter/confirm",
  "/newsletter/unsubscribe",
];

export default function robots() {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: PRIVATE_ROUTES,
      },
    ],
    sitemap: `${BASE_URL}/sitemap.xml`,
  };
}
