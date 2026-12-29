import type { MetadataRoute } from 'next';
export default function robots():MetadataRoute.Robots {
  const url=process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/,'');
  return {rules:{userAgent:'*',allow:['/','/release/','/llms.txt'],disallow:['/api/','/dashboard/','/recipe/','/playground','/sign-in','/auth/']},...(url?{sitemap:url+'/sitemap.xml'}:{})};
}
