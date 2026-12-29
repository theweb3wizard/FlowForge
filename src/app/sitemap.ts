import type { MetadataRoute } from 'next';
// The beta has no publicly indexed user data. Configure actual verified host.
export default function sitemap():MetadataRoute.Sitemap {
  const url=process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/,'');
  return url?[{url:url+'/release/index.html',changeFrequency:'monthly',priority:1}]:[];
}
