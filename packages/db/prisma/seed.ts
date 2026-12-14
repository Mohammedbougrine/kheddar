/**
 * Données de démo : un administrateur, des catégories.
 * Téléphone admin : SEED_ADMIN_PHONE (format +2126XXXXXXXX), sinon +212600000000.
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const phone = process.env.SEED_ADMIN_PHONE ?? '+212600000000';
  await prisma.user.upsert({
    where: { phone },
    update: { roles: { set: ['ADMIN'] } },
    create: { phone, fullName: 'Admin KHEddAR', roles: ['ADMIN'] },
  });
  const categories = [
    { slug: 'epicerie', nameFr: 'Épicerie', nameAr: 'بقالة' },
    { slug: 'restaurants', nameFr: 'Restaurants', nameAr: 'مطاعم' },
    { slug: 'pharmacie-parapharmacie', nameFr: 'Parapharmacie', nameAr: 'شبه صيدلية' },
    { slug: 'boulangerie', nameFr: 'Boulangerie', nameAr: 'مخبزة' },
  ];
  for (const c of categories) await prisma.category.upsert({ where: { slug: c.slug }, update: c, create: c });
  console.log(`Seed OK (admin ${phone})`);
}

main().finally(() => prisma.$disconnect());
