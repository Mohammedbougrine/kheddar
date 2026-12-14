import type { ReactNode } from 'react';
import { LOCALES, RTL_LOCALES, type Locale } from '@kheddar/shared';
import '../globals.css';

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export default async function LocaleLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const dir = RTL_LOCALES.includes(locale as Locale) ? 'rtl' : 'ltr';
  return (
    <html lang={locale} dir={dir}>
      <body className="min-h-screen bg-white text-slate-900">{children}</body>
    </html>
  );
}
