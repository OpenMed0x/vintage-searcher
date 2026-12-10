import Link from "next/link";
import { getTranslations } from "next-intl/server";
import SubscribeForm from "./SubscribeForm";

// Server component: the footer copy comes from the locale cookie, so a Japanese
// visitor sees Japanese navigation instead of English chrome around translated
// headings.
export default async function SiteFooter() {
  const t = await getTranslations("footer");

  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <div>
          <div className="footer-brand">
            Vintage<span>Searcher</span>
          </div>
          <p className="footer-intro">{t("intro")}</p>
          <p className="footer-disclaimer">{t("disclaimer")}</p>
          <SubscribeForm compact />
        </div>

        <nav className="footer-col" aria-label={t("explore")}>
          <h4>{t("explore")}</h4>
          <Link href="/wines">{t("linkWines")}</Link>
          <Link href="/vintages">{t("linkVintages")}</Link>
          <Link href="/regions">{t("linkRegions")}</Link>
          <Link href="/search">{t("linkSearch")}</Link>
          <Link href="/maps">{t("linkMaps")}</Link>
          <Link href="/sommelier">{t("linkSommelier")}</Link>
        </nav>

        <nav className="footer-col" aria-label={t("knowledge")}>
          <h4>{t("knowledge")}</h4>
          <Link href="/articles">{t("linkArticles")}</Link>
          <Link href="/learn">{t("linkLearn")}</Link>
          <Link href="/encyclopedia">{t("linkEncyclopedia")}</Link>
          <Link href="/vintages/france/bordeaux">{t("linkBordeaux")}</Link>
          <Link href="/data-sources">{t("linkSources")}</Link>
        </nav>

        <nav className="footer-col" aria-label={t("account")}>
          <h4>{t("account")}</h4>
          <Link href="/saved">{t("linkCellar")}</Link>
          <Link href="/notes">{t("linkNotes")}</Link>
          <Link href="/studio">{t("linkStudio")}</Link>
          <Link href="/membership">{t("linkMembership")}</Link>
          <Link href="/login">{t("linkLogin")}</Link>
          <Link href="/register">{t("linkRegister")}</Link>
        </nav>
      </div>

      <div className="container footer-bottom">
        <span>© {new Date().getFullYear()} Vintage Searcher</span>
        <span>
          <Link href="/privacy">{t("privacy")}</Link> ·{" "}
          <Link href="/cookies">{t("cookies")}</Link> ·{" "}
          <Link href="/terms">{t("terms")}</Link> ·{" "}
          <Link href="/data-sources">{t("sources")}</Link> ·{" "}
          <a href="/feed.xml">{t("rss")}</a>
        </span>
      </div>
    </footer>
  );
}
