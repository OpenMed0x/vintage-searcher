import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

// The release number exists twice — package.json for the registry, lib/version.js
// for the bundle. This suite is what keeps them equal; without it the badge, the
// error rows and the git tag drift apart silently.

const pkg = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8"));
const { APP_VERSION, RELEASE_SERIES, releaseStamp } = await import("../../lib/version.js");

test("APP_VERSION matches package.json", () => {
  assert.equal(APP_VERSION, pkg.version);
});

test("the version is valid semver with an optional pre-release tag", () => {
  assert.match(APP_VERSION, /^\d+\.\d+\.\d+(-[0-9a-z][0-9a-z.]*)?$/);
  assert.equal(RELEASE_SERIES, APP_VERSION.split("-")[0]);
  assert.match(RELEASE_SERIES, /^\d+\.\d+\.\d+$/);
});

test("releaseStamp falls back to the packaged version and stays short", () => {
  const previous = process.env.APP_RELEASE;
  delete process.env.APP_RELEASE;
  assert.equal(releaseStamp(), APP_VERSION);

  process.env.APP_RELEASE = "1.0.0-rc.1+sha.abcdef0";
  assert.equal(releaseStamp(), "1.0.0-rc.1+sha.abcdef0");

  if (previous === undefined) delete process.env.APP_RELEASE;
  else process.env.APP_RELEASE = previous;
});
