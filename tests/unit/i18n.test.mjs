import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const LOCALES = ["en", "zh", "ja", "fr", "de", "it"];

function load(locale) {
  const path = new URL(`../../i18n/messages/${locale}.json`, import.meta.url);
  return JSON.parse(readFileSync(path, "utf8"));
}

function flatten(node, prefix = "") {
  return Object.entries(node).flatMap(([key, value]) =>
    value && typeof value === "object"
      ? flatten(value, `${prefix}${key}.`)
      : [`${prefix}${key}`],
  );
}

const messages = Object.fromEntries(LOCALES.map((code) => [code, load(code)]));

test("every locale exposes the same keys as English", () => {
  const reference = new Set(flatten(messages.en));

  for (const code of LOCALES) {
    const keys = new Set(flatten(messages[code]));
    const missing = [...reference].filter((key) => !keys.has(key));
    const extra = [...keys].filter((key) => !reference.has(key));
    assert.deepEqual(missing, [], `${code} is missing ${missing.join(", ")}`);
    assert.deepEqual(extra, [], `${code} has extra ${extra.join(", ")}`);
  }
});

test("no locale ships an empty string", () => {
  for (const code of LOCALES) {
    const empty = [];
    const walk = (node, prefix = "") => {
      for (const [key, value] of Object.entries(node)) {
        const path = `${prefix}${key}`;
        if (value && typeof value === "object") walk(value, `${path}.`);
        else if (typeof value !== "string" || value.trim() === "") empty.push(path);
      }
    };
    walk(messages[code]);
    assert.deepEqual(empty, [], `${code} has empty values: ${empty.join(", ")}`);
  }
});

test("interpolated messages keep their placeholder", () => {
  assert.match(messages.en.home.wowPublished, /\{date\}/);
  for (const code of LOCALES) {
    assert.match(messages[code].home.wowPublished, /\{date\}/, `${code} lost {date}`);
  }
});

test("the untranslated-content note is present in every locale", () => {
  for (const code of LOCALES) {
    assert.ok(
      messages[code].common.langNote.length > 20,
      `${code} should explain what is and is not translated`,
    );
  }
});
