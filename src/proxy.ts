import { NextResponse, type NextRequest } from 'next/server';
export async function proxy(request: NextRequest) {
  if(request.nextUrl.pathname.startsWith('/api/'))return NextResponse.json({error:'Legacy endpoint disabled in Release Assurance beta.'},{status:410});
  return NextResponse.redirect(new URL('/release/index.html',request.url));
}
export const config={matcher:['/dashboard/:path*','/recipe/:path*','/playground','/api/compile','/api/generate','/api/explain','/api/audit','/api/generate-recipe']};
