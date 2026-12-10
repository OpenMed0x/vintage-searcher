"use client";

import {useRouter} from "next/navigation";
import {useState} from "react";
import { useTranslations } from "next-intl";
import { setLocaleCookie } from "@/lib/locale";

const languages = [
  {code: "en", label: "English"},
  {code: "zh", label: "中文"},
  {code: "ja", label: "日本語"},
  {code: "fr", label: "Français"},
  {code: "de", label: "Deutsch"},
  {code: "it", label: "Italiano"},
];

export default function LanguageSwitcher({locale}) {
  const common = useTranslations("common");
  const router = useRouter();
  const [open, setOpen] = useState(false);

  function changeLanguage(code) {
    setLocaleCookie(code);

    setOpen(false);

    router.refresh();
  }

  const current =
    languages.find((language) => language.code === locale) ||
    languages[0];

  return (
    <div className="language-switcher">
      <button
        type="button"
        className="language-button"
        onClick={() => setOpen(!open)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Change language, current ${current.label}`}
      >
        {current.code.toUpperCase()}
        <span aria-hidden="true">⌄</span>
      </button>

      {open && (
        <div className="language-menu" role="listbox">
          {languages.map((language) => (
            <button
              key={language.code}
              type="button"
              role="option"
              aria-selected={language.code === current.code}
              onClick={() => changeLanguage(language.code)}
            >
              {language.label}
            </button>
          ))}
          <p className="language-note">{common("langNote")}</p>
        </div>
      )}
    </div>
  );
}