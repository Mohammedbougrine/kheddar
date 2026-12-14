/** Mêmes champs et listes que le web (apps/web/lib/forms.ts). */
export type Kind = 'MERCHANT' | 'COURIER';

export const FIELDS: Record<Kind, { key: string; required: boolean }[]> = {
  MERCHANT: [
    { key: 'legalName', required: true },
    { key: 'displayNameFr', required: true },
    { key: 'displayNameAr', required: false },
    { key: 'storeAddress', required: true },
    { key: 'contactName', required: true },
  ],
  COURIER: [
    { key: 'fullName', required: true },
    { key: 'vehicle', required: true },
  ],
};

export const DOC_TYPES: Record<Kind, string[]> = {
  MERCHANT: ['REGISTRE_COMMERCE', 'PATENTE', 'CIN_RECTO', 'CIN_VERSO', 'RIB', 'PHOTO', 'AUTRE'],
  COURIER: ['CIN_RECTO', 'CIN_VERSO', 'PERMIS', 'CARTE_GRISE', 'PHOTO', 'AUTRE'],
};

export const DOC_LABELS: Record<string, { fr: string; ar: string }> = {
  CIN_RECTO: { fr: 'CIN (recto)', ar: 'البطاقة الوطنية (الوجه)' },
  CIN_VERSO: { fr: 'CIN (verso)', ar: 'البطاقة الوطنية (الظهر)' },
  REGISTRE_COMMERCE: { fr: 'Registre de commerce', ar: 'السجل التجاري' },
  PATENTE: { fr: 'Patente', ar: 'الضريبة المهنية' },
  PERMIS: { fr: 'Permis de conduire', ar: 'رخصة السياقة' },
  CARTE_GRISE: { fr: 'Carte grise', ar: 'البطاقة الرمادية' },
  PHOTO: { fr: 'Photo', ar: 'صورة' },
  RIB: { fr: 'RIB', ar: 'رقم الحساب البنكي' },
  AUTRE: { fr: 'Autre', ar: 'أخرى' },
};

export const ZONE_LABELS: Record<string, { fr: string; ar: string }> = {
  TEMARA: { fr: 'Témara', ar: 'تمارة' },
  RABAT: { fr: 'Rabat', ar: 'الرباط' },
  SALE: { fr: 'Salé', ar: 'سلا' },
  KENITRA: { fr: 'Kénitra', ar: 'القنيطرة' },
};
