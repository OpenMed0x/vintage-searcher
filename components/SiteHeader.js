"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations, useLocale } from "next-intl";
import LanguageSwitcher from "./LanguageSwitcher";
import { useAuth } from "./AuthProvider";

const navItems = [
  ["articles", "/articles"],
  ["learn", "/learn"],
  ["vintages", "/vintages"],
  ["regions", "/regions"],
  ["wines", "/wines"],
  ["sommelier", "/sommelier"],
];

export default function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const t = useTranslations("nav");
  const common = useTranslations("common");
  const locale = useLocale();
  const { user } = useAuth();

  const accountLabel = user
    ? user.name || user.email?.split("@")[0] || "Account"
    : common("login");

  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link href="/" className="site-logo">
          Vintage<span>Searcher</span>
        </Link>

        <nav className="desktop-nav">
          {navItems.map(([key, href]) => (
            <Link key={key} href={href}>
              {t(key)}
            </Link>
          ))}
        </nav>

        <div className="header-actions">
          <Link href="/search" className="icon-button" aria-label={common("search")}>
            ⌕
          </Link>

          <LanguageSwitcher locale={locale} />

          <Link href={user ? "/account" : "/login"} className="header-login">
            {accountLabel}
          </Link>

          <Link href="/membership" className="member-button">
            {common("membership")}
          </Link>

          <button
            type="button"
            className="mobile-menu-button"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Toggle menu"
            aria-expanded={menuOpen}
          >
            {menuOpen ? "×" : "☰"}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="mobile-menu">
          {navItems.map(([key, href]) => (
            <Link key={key} href={href} onClick={() => setMenuOpen(false)}>
              {t(key)}
            </Link>
          ))}
          <Link href="/search" onClick={() => setMenuOpen(false)}>
            {common("search")}
          </Link>
          <Link href="/saved" onClick={() => setMenuOpen(false)}>
            {t("cellar")}
          </Link>
          <Link href="/notes" onClick={() => setMenuOpen(false)}>
            {t("notes")}
          </Link>
          <Link
            href={user ? "/account" : "/login"}
            onClick={() => setMenuOpen(false)}
          >
            {accountLabel}
          </Link>
          <Link href="/membership" onClick={() => setMenuOpen(false)}>
            {common("membership")}
          </Link>
        </div>
      )}
    </header>
  );
}
