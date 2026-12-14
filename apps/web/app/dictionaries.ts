import type { Locale } from '@kheddar/shared';

export const dict: Record<Locale, Record<string, string>> = {
  fr: {
    tagline: 'Vos commerçants préférés, livrés chez vous',
    customer: 'Commander',
    merchant: 'Espace commerçant',
    courier: 'Espace livreur',
    admin: 'Back-office',
    zones: 'Témara · Rabat · Salé · Kénitra',
    cod: 'Paiement à la livraison',
  },
  ar: {
    tagline: 'متاجرك المفضلة، توصل إلى بابك',
    customer: 'اطلب الآن',
    merchant: 'فضاء التاجر',
    courier: 'فضاء الموزع',
    admin: 'لوحة الإدارة',
    zones: 'تمارة · الرباط · سلا · القنيطرة',
    cod: 'الدفع عند الاستلام',
  },
};
