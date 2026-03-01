/**
 * Proxy an external image URL through our API route.
 * This solves CORS issues when loading Discogs CDN images as WebGL textures.
 */
export function proxyImageUrl(url: string): string {
  return `/api/image-proxy?url=${encodeURIComponent(url)}`;
}
