import { NextResponse, type NextRequest } from 'next/server';

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname === '/') {
    const lang = req.headers.get('accept-language')?.startsWith('ar') ? 'ar' : 'fr';
    return NextResponse.redirect(new URL(`/${lang}`, req.url));
  }
}
export const config = { matcher: ['/'] };
