import Link from 'next/link';
import { getDict } from '../dictionaries';
import { Logo } from '../../components/logo';
import { IconBag, IconBike, IconPin, IconShield, IconStore, IconChart } from '../../components/icons';

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = getDict(locale);
  const other = locale === 'ar' ? 'fr' : 'ar';
  const cards = [
    { k: 'customer', desc: t.customerDesc, href: `/${locale}/login`, icon: <IconBag size={22} /> },
    { k: 'merchant', desc: t.merchantDesc, href: `/${locale}/partner?kind=MERCHANT`, icon: <IconStore size={22} /> },
    { k: 'courier', desc: t.courierDesc, href: `/${locale}/partner?kind=COURIER`, icon: <IconBike size={22} /> },
    { k: 'admin', desc: t.adminDesc, href: `/${locale}/admin`, icon: <IconChart size={22} /> },
  ] as const;

  return (
    <div className="min-h-screen">
      <section className="relative overflow-hidden bg-brand-900 text-white">
        <div className="pointer-events-none absolute -end-24 -top-24 h-72 w-72 rounded-full bg-brand-700/60" />
        <div className="pointer-events-none absolute -bottom-32 end-1/3 h-64 w-64 rounded-full bg-accent-500/10" />
        <div className="relative mx-auto max-w-6xl px-4 pb-16 pt-5 sm:px-6">
          <header className="flex items-center justify-between">
            <Logo size={44} tagline={locale === 'ar' ? 'اطلب • اشترِ • استلم' : true} />
            <Link href={`/${other}`} className="rounded-full border border-white/30 px-3 py-1 text-sm hover:bg-white/10">
              {other === 'ar' ? 'العربية' : 'Français'}
            </Link>
          </header>
          <div className="mt-12 max-w-xl">
            <h1 className="text-3xl font-extrabold leading-tight sm:text-5xl">
              {t.heroTitle} <span className="text-accent-500">{locale === 'ar' ? '' : 'à Rabat'}</span>
            </h1>
            <p className="mt-4 text-base text-white/85 sm:text-lg">{t.heroSub}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href={`/${locale}/login`} className="rounded-xl bg-accent-500 px-6 py-3 font-semibold text-brand-950 hover:bg-accent-400">{t.start}</Link>
              <span className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-4 py-3 text-sm text-white/85">{t.cod}</span>
            </div>
          </div>
        </div>
      </section>

      <section className="relative z-10 mx-auto -mt-10 grid max-w-6xl grid-cols-1 gap-4 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
        {cards.map(({ k, desc, href, icon }) => (
          <Link key={k} href={href} className="group rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-brand-900 text-accent-500">{icon}</span>
            <h2 className="mt-4 font-bold text-brand-950">{t[k]}</h2>
            <p className="mt-1 text-sm text-slate-600">{desc}</p>
            <span className="mt-4 inline-block text-sm font-semibold text-brand-700 group-hover:underline">{t.open} {locale === 'ar' ? '←' : '→'}</span>
          </Link>
        ))}
      </section>

      <footer className="mx-auto mt-12 max-w-6xl px-4 pb-10 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-brand-900 px-5 py-4 text-sm text-white">
          <span className="inline-flex items-center gap-2"><IconPin size={18} />{t.location}</span>
          <span className="inline-flex items-center gap-2"><IconShield size={18} />{t.secure}</span>
          <span className="text-white/80">{t.cod}</span>
        </div>
      </footer>
    </div>
  );
}
