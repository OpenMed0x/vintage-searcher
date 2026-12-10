import { getRequestConfig } from "next-intl/server";
import { cookies } from "next/headers";

const locales = ["en", "zh", "ja", "fr", "de", "it"];

export default getRequestConfig(async () => {
  const cookieStore = await cookies();

  const savedLocale = cookieStore.get("NEXT_LOCALE")?.value;

  const locale = locales.includes(savedLocale)
    ? savedLocale
    : "en";

  return {
    locale,
    messages: (
      await import(`./messages/${locale}.json`)
    ).default,
  };
});