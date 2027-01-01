import { BROWSER_BOOKMARKS } from '../../data/bookmarks';

export const HOME_URL = 'about:home';

const EMBEDDABLE_HOSTS = new Set(
  BROWSER_BOOKMARKS.filter((b) => b.embeddable).map((b) => new URL(b.url).hostname.toLowerCase()),
);

/** Resolve portfolio links in MacWeb and supply HTTPS for bare hosts. */
export function normalizeUrl(raw: string): string {
  let address = raw.trim();
  while (address && address.toLowerCase() !== HOME_URL) {
    const url = /^https?:\/\//i.test(address) ? address : `https://${address}`;
    try {
      const { hostname, hash } = new URL(url);
      if (hostname !== 'justanorange.net' && hostname !== 'www.justanorange.net') return url;
      address = parseBrowserHash(hash).url.trim();
    } catch {
      return url;
    }
  }
  return HOME_URL;
}

/** Prefer bookmark slugs and encode other addresses as a single hash parameter. */
export function browserHashForUrl(url: string): string {
  if (!url || url === HOME_URL) return '#browser';
  const bm = BROWSER_BOOKMARKS.find((b) => b.url === url);
  if (bm) return `#browser/${bm.id}`;
  return `#browser?url=${encodeURIComponent(url)}`;
}

/** Distinguish non-browser routes from unknown bookmarks, which open Home. */
export function parseBrowserHash(rawHash: string): { isBrowser: boolean; url: string } {
  const clean = rawHash.replace(/^#/, '');
  if (clean.toLowerCase() === 'browser') return { isBrowser: true, url: HOME_URL };
  const slashMatch = clean.match(/^browser\/([^?#]+)$/i);
  if (slashMatch) {
    const slug = slashMatch[1].toLowerCase();
    const bm = BROWSER_BOOKMARKS.find((b) => b.id === slug);
    return { isBrowser: true, url: bm ? bm.url : HOME_URL };
  }
  const queryMatch = clean.match(/^browser\?url=(.+)$/i);
  if (queryMatch) {
    try {
      return { isBrowser: true, url: decodeURIComponent(queryMatch[1]) };
    } catch {
      return { isBrowser: true, url: HOME_URL };
    }
  }
  return { isBrowser: false, url: HOME_URL };
}

/** Allow only absolute HTTP and HTTPS destinations with a host. */
export function isValidHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (parsed.protocol === 'http:' || parsed.protocol === 'https:') && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

/** Use live frames for configured preview hosts and GitHub Pages. */
export function isUrlEmbeddable(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return EMBEDDABLE_HOSTS.has(host) || host.endsWith('.github.io');
  } catch {
    return false;
  }
}

/** Recognize repository roots so deeper paths continue through the ordinary web reader. */
export function parseGithubRepo(url: string): { owner: string; repo: string } | null {
  try {
    const u = new URL(url);
    if (u.hostname.toLowerCase() !== 'github.com') return null;
    const parts = u.pathname.split('/').filter(Boolean);
    if (parts.length === 2) return { owner: parts[0], repo: parts[1] };
  } catch {}
  return null;
}

/** Only the Google root uses the local search form. */
export function isGoogleHome(url: string): boolean {
  try {
    const u = new URL(url);
    const host = u.hostname.toLowerCase();
    return (host === 'google.com' || host === 'www.google.com') && (u.pathname === '/' || u.pathname === '');
  } catch {
    return false;
  }
}
