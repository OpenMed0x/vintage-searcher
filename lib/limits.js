/**
 * Free-tier quotas.
 *
 * Kept in its own module so server components (pricing copy) can read the
 * numbers without pulling in the browser-side cloud SDK.
 */
export const FREE_LIMITS = {
  savedWines: 20,
  notesPerMonth: 5,
  sommelierPerDay: 5,
};
