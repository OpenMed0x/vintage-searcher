// Single source of truth for the release number shown in the UI and stamped on
// every error group.
//
// It is a literal rather than an import of package.json so client components can
// use it without pulling the whole manifest into the bundle. A unit test fails
// the build if it drifts from package.json, which is the only way two sources of
// truth stay honest.

export const APP_VERSION = "1.0.0-rc.2";

/** Semver without the pre-release tag, for places that only need the series. */
export const RELEASE_SERIES = APP_VERSION.split("-")[0];

/** What gets written onto error rows. Overridable for a CI build stamp. */
export function releaseStamp() {
  return (process.env.APP_RELEASE || APP_VERSION).slice(0, 40);
}
