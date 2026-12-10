export function setLocaleCookie(code) {
  if (typeof document === "undefined") return;
  document.cookie = `NEXT_LOCALE=${code}; path=/; max-age=31536000; samesite=lax`;
}
