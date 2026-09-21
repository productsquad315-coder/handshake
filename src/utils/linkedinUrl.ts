export function canonicalizeLinkedInUrl(url: string): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (!parsed.hostname.includes('linkedin.com')) return null;
    let pathname = parsed.pathname;
    if (pathname.endsWith('/')) pathname = pathname.slice(0, -1);
    return `https://www.linkedin.com${pathname}`;
  } catch {
    return null;
  }
}
