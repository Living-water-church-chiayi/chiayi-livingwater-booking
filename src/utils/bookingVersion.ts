// Keep the original booking link, including any LINE query parameters. A new
// URL bypasses cached HTML without clearing the borrower's browser identity.
export function bookingUpdateUrl(version: unknown, loadedEntry: string, href: string): string | null {
  if (!version || typeof version !== 'object' || !('entry' in version)) return null;
  const entry = version.entry;
  if (typeof entry !== 'string' || !/^assets\/index-[\w-]+\.js$/.test(entry)) return null;
  if (new URL(entry, href).href === loadedEntry) return null;
  const url = new URL(href);
  url.searchParams.set('bookingVersion', entry.slice('assets/index-'.length, -3));
  return url.href;
}
