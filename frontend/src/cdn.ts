const rawCdnBase = (import.meta.env.VITE_CDN_BASE_URL || '').trim().replace(/\/+$/, '');

export const CDN_BASE_URL = rawCdnBase;

/**
 * Resolves public asset and cacheable media URLs through the configured CDN edge origin
 * while keeping authenticated `/api/v1/uploads/*`, `blob:`, `data:`, and external URLs intact.
 */
export function resolveMediaUrl(url: string): string {
  if (!url) return '';
  if (
    !rawCdnBase ||
    url.startsWith('http://') ||
    url.startsWith('https://') ||
    url.startsWith('blob:') ||
    url.startsWith('data:')
  ) {
    return url;
  }

  // Private upload IDs require Bearer token via Axios and should hit API directly.
  if (url.startsWith('/api/v1/uploads/')) {
    return url;
  }

  // Static public assets & public NGO logos can be routed via CDN origin when configured.
  if (url.startsWith('/')) {
    return `${rawCdnBase}${url}`;
  }
  return `${rawCdnBase}/${url}`;
}
