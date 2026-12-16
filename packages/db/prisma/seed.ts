/**
 * Données de départ.
 * - Toujours : l'administrateur (SEED_ADMIN_PHONE, sinon +212600000000) et les rayons.
 * - Hors production (APP_ENV != production) ou si SEED_DEMO=true : commerçants, produits et comptes de démonstration.
 */
import { PrismaClient, type Zone } from '@prisma/client';

const prisma = new PrismaClient();

const CATEGORIES = [
  { slug: 'fruits', nameFr: 'Fruits', nameAr: 'فواكه', emoji: '🍊', position: 1 },
  { slug: 'legumes', nameFr: 'Légumes', nameAr: 'خضر', emoji: '🥕', position: 2 },
  { slug: 'herbes-salades', nameFr: 'Herbes et salades', nameAr: 'أعشاب وسلطات', emoji: '🌿', position: 3 },
  { slug: 'paniers', nameFr: 'Nos paniers', nameAr: 'سلالنا', emoji: '🧺', position: 4 },
  { slug: 'viande', nameFr: 'Viandes et volailles', nameAr: 'لحوم ودواجن', emoji: '🥩', position: 5 },
  { slug: 'poisson', nameFr: 'Poissons', nameAr: 'أسماك', emoji: '🐟', position: 6 },
  { slug: 'produits-laitiers', nameFr: 'Crèmerie', nameAr: 'ألبان وأجبان', emoji: '🧀', position: 7 },
  { slug: 'boulangerie', nameFr: 'Boulangerie', nameAr: 'مخبزة', emoji: '🥖', position: 8 },
  { slug: 'epicerie', nameFr: 'Épicerie', nameAr: 'بقالة', emoji: '🫙', position: 9 },
  { slug: 'olives-epices', nameFr: 'Olives et épices', nameAr: 'زيتون وتوابل', emoji: '🫒', position: 10 },
];
const OLD_CATEGORIES = ['restaurants', 'pharmacie-parapharmacie'];

type P = [cat: string, fr: string, ar: string, unit: string, emoji: string, price: number, opts?: { was?: number; featured?: boolean; desc?: string }];

const DEMO: { id: string; owner: string; legalName: string; fr: string; ar: string; zone: Zone; store: string; products: P[] }[] = [
  {
    id: '0b9c7c1e-1000-4000-8000-000000000001', owner: '+212600000001', legalName: 'Marché Frais Témara SARL', fr: 'Marché Frais Témara', ar: 'السوق الطازج تمارة', zone: 'TEMARA', store: 'Marché central, Témara',
    products: [
      ['fruits', 'Oranges navel', 'برتقال نافيل', 'kg', '🍊', 8, { featured: true, desc: 'Oranges juteuses du Gharb, idéales en jus ou en dessert.' }],
      ['fruits', 'Bananes', 'موز', 'kg', '🍌', 16, { featured: true }],
      ['fruits', 'Pommes golden', 'تفاح ذهبي', 'kg', '🍏', 18, { was: 22 }],
      ['fruits', 'Fraises', 'فراولة', 'barquette 500 g', '🍓', 15, { featured: true, desc: 'Fraises de Moulay Bousselham, cueillies la veille.' }],
      ['fruits', 'Avocats', 'أفوكادو', 'kg', '🥑', 30, { was: 35 }],
      ['fruits', 'Raisin noir', 'عنب أسود', 'sachet 1 kg', '🍇', 25],
      ['fruits', 'Citrons', 'حامض', 'kg', '🍋', 10],
      ['fruits', 'Grenades', 'رمان', 'kg', '🍎', 20],
      ['legumes', 'Tomates', 'طماطم', 'kg', '🍅', 7, { featured: true }],
      ['legumes', 'Pommes de terre', 'بطاطس', 'kg', '🥔', 6, { featured: true }],
      ['legumes', 'Oignons', 'بصل', 'kg', '🧅', 6],
      ['legumes', 'Carottes', 'جزر', 'kg', '🥕', 6, { was: 8 }],
      ['legumes', 'Courgettes', 'كوسة', 'kg', '🥒', 9],
      ['legumes', 'Poivrons', 'فلفل', 'kg', '🫑', 12],
      ['legumes', 'Brocoli', 'بروكلي', 'kg', '🥦', 28],
      ['legumes', 'Aubergines', 'باذنجان', 'kg', '🍆', 9],
      ['herbes-salades', 'Menthe', 'نعناع', 'botte', '🌿', 3, { featured: true, desc: 'Menthe fraîche pour le thé.' }],
      ['herbes-salades', 'Coriandre', 'قزبر', 'botte', '🌿', 2],
      ['herbes-salades', 'Persil', 'معدنوس', 'botte', '🌿', 2],
      ['herbes-salades', 'Laitue', 'خس', 'pièce', '🥬', 5],
      ['paniers', 'Panier Essentiel', 'سلة الأساسيات', 'panier 6 kg', '🧺', 99, { featured: true, desc: 'Tomates, pommes de terre, oignons, carottes, courgettes et herbes pour la semaine.' }],
      ['paniers', 'Panier Grande Famille', 'سلة العائلة الكبيرة', 'panier 12 kg', '🧺', 179, { was: 199, desc: 'Fruits et légumes de saison pour une famille de 5 à 6 personnes.' }],
      ['paniers', 'Panier Salades et Fruits', 'سلة السلطات والفواكه', 'panier 5 kg', '🧺', 119],
    ],
  },
  {
    id: '0b9c7c1e-1000-4000-8000-000000000002', owner: '+212600000004', legalName: 'Boucherie Al Baraka', fr: 'Boucherie Al Baraka', ar: 'مجزرة البركة', zone: 'RABAT', store: 'Avenue Hassan II, Rabat',
    products: [
      ['viande', 'Viande hachée de bœuf', 'لحم بقري مفروم', 'kg', '🥩', 110, { featured: true }],
      ['viande', 'Côtelettes d’agneau', 'ريش الغنم', 'kg', '🍖', 130],
      ['viande', 'Poulet fermier entier', 'دجاج بلدي', 'pièce ~1,5 kg', '🍗', 85, { was: 95, featured: true }],
      ['viande', 'Blanc de dinde', 'صدر الديك الرومي', 'kg', '🍗', 75],
      ['viande', 'Merguez maison', 'مرقاز', 'kg', '🌭', 90],
      ['poisson', 'Sardines', 'سردين', 'kg', '🐟', 15, { featured: true }],
      ['poisson', 'Daurade royale', 'دوراد', 'kg', '🐠', 80],
      ['poisson', 'Crevettes', 'قمرون', 'kg', '🦐', 120, { was: 140 }],
      ['poisson', 'Filet de merlan', 'فيلي النازلي', 'kg', '🐟', 70],
    ],
  },
  {
    id: '0b9c7c1e-1000-4000-8000-000000000003', owner: '+212600000005', legalName: 'Épicerie Fine Salé', fr: 'Épicerie Fine Salé', ar: 'البقالة الراقية سلا', zone: 'SALE', store: 'Bab Lamrissa, Salé',
    products: [
      ['epicerie', 'Huile d’olive extra vierge', 'زيت الزيتون البكر', 'bouteille 1 L', '🫒', 75, { featured: true }],
      ['epicerie', 'Miel d’euphorbe', 'عسل الدغموس', 'pot 500 g', '🍯', 120],
      ['epicerie', 'Amlou', 'أملو', 'pot 250 g', '🥜', 60, { was: 70 }],
      ['epicerie', 'Couscous fin', 'كسكس رقيق', 'sachet 1 kg', '🌾', 14],
      ['epicerie', 'Thé vert gunpowder', 'أتاي', 'paquet 200 g', '🍵', 18],
      ['epicerie', 'Dattes Mejhoul', 'تمر المجهول', 'boîte 1 kg', '🌴', 95, { featured: true }],
      ['olives-epices', 'Olives vertes cassées', 'زيتون مرحي', 'barquette 500 g', '🫒', 12],
      ['olives-epices', 'Olives noires beldi', 'زيتون أسود بلدي', 'barquette 500 g', '🫒', 15],
      ['olives-epices', 'Ras el hanout', 'رأس الحانوت', 'sachet 100 g', '🌶️', 20],
      ['olives-epices', 'Cumin moulu', 'كمون', 'sachet 100 g', '🧂', 10],
      ['produits-laitiers', 'Lben', 'لبن', 'bouteille 1 L', '🥛', 9],
      ['produits-laitiers', 'Jben frais', 'جبن بلدي', 'pièce 250 g', '🧀', 18],
      ['produits-laitiers', 'Œufs beldi', 'بيض بلدي', 'plateau de 12', '🥚', 30, { featured: true }],
      ['boulangerie', 'Pain khobz', 'خبز', 'pièce', '🥖', 2],
      ['boulangerie', 'Msemen', 'مسمن', 'lot de 5', '🫓', 15],
      ['boulangerie', 'Cornes de gazelle', 'كعب الغزال', 'boîte 500 g', '🥐', 70],
    ],
  },
];

async function user(phone: string, fullName: string, roles: ('CUSTOMER' | 'MERCHANT' | 'COURIER' | 'ADMIN' | 'HUB')[]) {
  return prisma.user.upsert({ where: { phone }, update: { fullName, roles: { set: roles } }, create: { phone, fullName, roles } });
}

async function demo() {
  const cats = Object.fromEntries((await prisma.category.findMany()).map((c) => [c.slug, c.id]));
  for (const m of DEMO) {
    const owner = await user(m.owner, `Gérant ${m.fr}`, ['CUSTOMER', 'MERCHANT']);
    await prisma.merchant.upsert({
      where: { id: m.id },
      update: { displayNameFr: m.fr, displayNameAr: m.ar, active: true },
      create: { id: m.id, legalName: m.legalName, displayNameFr: m.fr, displayNameAr: m.ar, zone: m.zone, active: true },
    });
    await prisma.merchantMember.upsert({ where: { userId_merchantId: { userId: owner.id, merchantId: m.id } }, update: {}, create: { userId: owner.id, merchantId: m.id } });
    if (!(await prisma.store.findFirst({ where: { merchantId: m.id } }))) await prisma.store.create({ data: { merchantId: m.id, name: m.fr, address: m.store, zone: m.zone } });
    for (const [cat, fr, ar, unit, emoji, price, o = {}] of m.products) {
      const data = { categoryId: cats[cat], nameFr: fr, nameAr: ar, unit, emoji, priceCents: BigInt(price * 100), compareAtCents: o.was ? BigInt(o.was * 100) : null, featured: !!o.featured, descriptionFr: o.desc ?? null };
      const existing = await prisma.product.findFirst({ where: { merchantId: m.id, nameFr: fr } });
      if (existing) await prisma.product.update({ where: { id: existing.id }, data });
      else await prisma.product.create({ data: { ...data, merchantId: m.id } });
    }
  }
  await user('+212600000002', 'Opérateur local Témara', ['CUSTOMER', 'HUB']);
  for (const [phone, name, zone] of [['+212600000003', 'Youssef (livreur KHEddAR)', 'TEMARA'], ['+212600000006', 'Hamza (livreur KHEddAR)', 'RABAT']] as const) {
    const u = await user(phone, name, ['CUSTOMER', 'COURIER']);
    await prisma.courier.upsert({ where: { userId: u.id }, update: { active: true, fleet: 'KHEDDAR' }, create: { userId: u.id, fleet: 'KHEDDAR', zone, vehicle: 'Moto', active: true } });
  }
  console.log('Démo : commerçants +212600000001/4/5, local +212600000002, livreurs +212600000003/6');
}

async function main() {
  const phone = process.env.SEED_ADMIN_PHONE ?? '+212600000000';
  await prisma.user.upsert({ where: { phone }, update: { roles: { set: ['ADMIN', 'HUB'] } }, create: { phone, fullName: 'Admin KHEddAR', roles: ['ADMIN', 'HUB'] } });
  for (const c of CATEGORIES) await prisma.category.upsert({ where: { slug: c.slug }, update: c, create: c });
  await prisma.category.deleteMany({ where: { slug: { in: OLD_CATEGORIES }, products: { none: {} } } });
  const prod = (process.env.APP_ENV ?? (process.env.NODE_ENV === 'production' ? 'production' : 'development')) === 'production';
  if (!prod || process.env.SEED_DEMO === 'true') await demo();
  console.log(`Seed OK (admin ${phone})`);
}

main().finally(() => prisma.$disconnect());
