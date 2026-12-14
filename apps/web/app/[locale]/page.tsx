import Link from 'next/link';
import { getDict } from '../dictionaries';

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = getDict(locale);
  const links = [
    { k: 'customer', href: `/${locale}/login` },
    { k: 'merchant', href: `/${locale}/partner?kind=MERCHANT` },
    { k: 'courier', href: `/${locale}/partner?kind=COURIER` },
    { k: 'admin', href: `/${locale}/admin` },
  ] as const;
  const other = locale === 'ar' ? 'fr' : 'ar';
  return (
    <main className="mx-auto max-w-5xl p-4 sm:p-8">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">KHEddAR</h1>
        <Link href={`/${other}`} className="text-sm underline">{other === 'ar' ? 'العربية' : 'Français'}</Link>
      </header>
      <p className="mt-6 text-lg">{t.tagline}</p>
      <p className="mt-1 text-sm text-slate-500">{t.zones} · {t.cod}</p>
      <nav className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {links.map(({ k, href }) => (
          <Link key={k} href={href} className="rounded-xl border p-4 hover:bg-slate-50">{t[k]}</Link>
        ))}
      </nav>
    </main>
  );
}
