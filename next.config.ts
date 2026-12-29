import type { NextConfig } from 'next';
const nextConfig: NextConfig = {
  // The prior wallet runner and AI playground are retained in source, not
  // reachable public surfaces. The supported beta is the read-only workspace.
  async redirects() {
    return [
      ...['/playground','/dashboard/:path*','/recipe/:path*','/sign-in','/auth/:path*','/pricing','/how-it-works','/privacy-policy','/terms-of-service','/refund-policy'].map(source=>({source,destination:'/release/index.html',permanent:false})),
      {source:'/release',destination:'/release/index.html',permanent:false},
    ];
  },
  async headers() {
    return [{
      source:'/release/:path*',
      headers:[
        {key:'Referrer-Policy',value:'no-referrer'},
        {key:'X-Content-Type-Options',value:'nosniff'},
        {key:'X-Frame-Options',value:'DENY'},
        {key:'Permissions-Policy',value:'camera=(), microphone=(), geolocation=(), payment=()'},
        {key:'Content-Security-Policy',value:"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src https: http://localhost:* http://127.0.0.1:* http://[::1]:*; base-uri 'none'; frame-ancestors 'none'; object-src 'none'; form-action 'none'"},
      ],
    }];
  },
};
export default nextConfig;
