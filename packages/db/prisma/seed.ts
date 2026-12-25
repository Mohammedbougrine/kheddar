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

/** Photos réelles libres de droits (licence Unsplash), par nom de produit. */
const PHOTOS: Record<string, string> = {
  'Oranges navel': '1611080626919-7cf5a9dbab5b',
  'Bananes': '1603833665858-e61d17a86224',
  'Pommes golden': '1731321967733-87167dba4415',
  'Fraises': '1566804770468-867f6158bda5',
  'Avocats': '1671624749229-7d37826013b5',
  'Raisin noir': '1596363505729-4190a9506133',
  'Citrons': '1590502593747-42a996133562',
  'Grenades': '1760333949041-1c6e16f1c72c',
  'Tomates': '1582284540020-8acbe03f4924',
  'Pommes de terre': '1590165482129-1b8b27698780',
  'Oignons': '1618512496248-a07fe83aa8cb',
  'Carottes': '1590868309235-ea34bed7bd7f',
  'Courgettes': '1692956475726-d4a90d0dfbdf',
  'Poivrons': '1563565375-f3fdfdbefa83',
  'Brocoli': '1614336215203-05a588f74627',
  'Aubergines': '1683543122945-513029986574',
  'Menthe': '1618130070080-91f4d55a2383',
  'Coriandre': '1776089770931-e422e57f760c',
  'Persil': '1758055660473-a61e426ade6e',
  'Laitue': '1640958904159-51ae08bd3412',
  'Panier Essentiel': '1624668430039-0175a0fbf006',
  'Panier Grande Famille': '1635774855717-0aec182f92cc',
  'Panier Salades et Fruits': '1628689469838-524a4a973b8e',
  'Viande hachée de bœuf': '1612078894671-f11ba41d713e',
  'Côtelettes d’agneau': '1628543108325-1c27cd7246b3',
  'Poulet fermier entier': '1672787153720-e85fe802fd9f',
  'Blanc de dinde': '1604503468506-a8da13d82791',
  'Merguez maison': '1607623814075-e51df1bdc82f',
  'Sardines': '1655303717487-1a741e38fe3c',
  'Daurade royale': '1793630616708-4c82b6880678',
  'Crevettes': '1548587468-971ebe4c8c3b',
  'Filet de merlan': '1633244092661-4519a1ffc67e',
  'Huile d’olive extra vierge': '1474979266404-7eaacbcd87c5',
  'Miel d’euphorbe': '1587049352851-8d4e89133924',
  'Amlou': '1615110250484-e8c3b151b957',
  'Couscous fin': '1541518763669-27fef04b14ea',
  'Thé vert gunpowder': '1591299089616-c9604047b1a6',
  'Dattes Mejhoul': '1771231591559-d19c89ad118a',
  'Olives vertes cassées': '1698775942613-3e9fc114b2a1',
  'Olives noires beldi': '1596099477998-880bc06e09f9',
  'Ras el hanout': '1663325265966-0d17de3e85c5',
  'Cumin moulu': '1525289722380-f5bf1653d504',
  'Lben': '1639151082235-406d8eb262b9',
  'Jben frais': '1624806992066-5ffcf7ca186b',
  'Œufs beldi': '1506976785307-8732e854ad03',
  'Pain khobz': '1549413468-cd78edb7e75c',
  'Msemen': '1640625314547-aee9a7696589',
  'Cornes de gazelle': '1784386124506-617d0bec2e02',
};
/** Photos retirées parce qu'elles montraient autre chose : remplacées aussi dans les bases existantes. */
const WRONG_PHOTOS = ['1510130387422-82bed34b37e9'];
const photoUrl = (name: string) => (PHOTOS[name] ? `https://images.unsplash.com/photo-${PHOTOS[name]}?w=640&h=480&fit=crop&q=75&auto=format` : null);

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
  // Compte existant laissé tel quel : le seed tourne à chaque déploiement et annulerait sinon les changements du back-office.
  return prisma.user.upsert({ where: { phone }, update: {}, create: { phone, fullName, roles } });
}

async function demo() {
  const cats = Object.fromEntries((await prisma.category.findMany()).map((c) => [c.slug, c.id]));
  for (const m of DEMO) {
    const owner = await user(m.owner, `Gérant ${m.fr}`, ['CUSTOMER', 'MERCHANT']);
    await prisma.merchant.upsert({
      where: { id: m.id },
      update: { displayNameFr: m.fr, displayNameAr: m.ar }, // jamais « active » : le seed ne réactive pas une boutique désactivée
      create: { id: m.id, legalName: m.legalName, displayNameFr: m.fr, displayNameAr: m.ar, zone: m.zone, active: true },
    });
    await prisma.merchantMember.upsert({ where: { userId_merchantId: { userId: owner.id, merchantId: m.id } }, update: {}, create: { userId: owner.id, merchantId: m.id } });
    if (!(await prisma.store.findFirst({ where: { merchantId: m.id } }))) await prisma.store.create({ data: { merchantId: m.id, name: m.fr, address: m.store, zone: m.zone } });
    // Le seed tourne à chaque déploiement : une boutique déjà remplie appartient au commerçant et au back-office.
    // Ne rien y réécrire ni recréer, sinon un produit modifié reviendrait en arrière et un produit renommé apparaîtrait en double.
    const filled = (await prisma.product.count({ where: { merchantId: m.id } })) > 0;
    for (const [cat, fr, ar, unit, emoji, price, o = {}] of m.products) {
      if (filled) {
        await prisma.product.updateMany({ where: { merchantId: m.id, nameFr: fr, OR: WRONG_PHOTOS.map((id) => ({ imageUrl: { contains: id } })) }, data: { imageUrl: photoUrl(fr) } });
        continue;
      }
      const data = { categoryId: cats[cat], nameFr: fr, nameAr: ar, unit, emoji, priceCents: BigInt(price * 100), compareAtCents: o.was ? BigInt(o.was * 100) : null, featured: !!o.featured, descriptionFr: o.desc ?? null, imageUrl: photoUrl(fr) };
      await prisma.product.create({ data: { ...data, merchantId: m.id } });
    }
  }
  await user('+212600000002', 'Opérateur local Témara', ['CUSTOMER', 'HUB']);
  for (const [phone, name, zone] of [['+212600000003', 'Youssef (livreur KHEddAR)', 'TEMARA'], ['+212600000006', 'Hamza (livreur KHEddAR)', 'RABAT']] as const) {
    const u = await user(phone, name, ['CUSTOMER', 'COURIER']);
    await prisma.courier.upsert({ where: { userId: u.id }, update: {}, create: { userId: u.id, fleet: 'KHEDDAR', zone, vehicle: 'Moto', active: true } });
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
