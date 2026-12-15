import { createContext, useContext, useState, type ReactNode } from 'react';
import { getLocales } from 'expo-localization';

const fr = {
  tagline: 'Vos commerçants préférés, livrés chez vous',
  zones: 'Témara · Rabat · Salé · Kénitra',
  slogan: 'Commandez • Achetez • Recevez',
  heroTitle: 'Votre marketplace locale à Rabat',
  cod: 'Paiement à la livraison',
  login: 'Connexion',
  logout: 'Déconnexion',
  phone: 'Numéro de téléphone',
  sendCode: 'Recevoir le code',
  code: 'Code reçu par SMS',
  verify: 'Valider',
  myApplications: 'Mes dossiers',
  newMerchant: 'Devenir commerçant partenaire',
  newCourier: 'Devenir livreur',
  noApplication: 'Aucun dossier pour le moment.',
  save: 'Enregistrer',
  submit: 'Soumettre le dossier',
  close: 'Abandonner',
  documents: 'Pièces justificatives',
  addDocument: 'Ajouter une pièce',
  remove: 'Retirer',
  reviewerNote: 'Message de KHEddAR',
  missing: 'Champs manquants',
  back: 'Retour',
  'f.legalName': 'Raison sociale',
  'f.displayNameFr': 'Nom affiché (français)',
  'f.displayNameAr': 'Nom affiché (arabe)',
  'f.storeAddress': 'Adresse du point de vente',
  'f.contactName': 'Nom du responsable',
  'f.fullName': 'Nom complet',
  'f.vehicle': 'Véhicule',
  'f.zone': 'Zone',
  'st.DRAFT': 'Brouillon',
  'st.SUBMITTED': 'Soumis',
  'st.UNDER_REVIEW': 'En cours d’examen',
  'st.NEEDS_CORRECTION': 'À corriger',
  'st.APPROVED': 'Approuvé',
  'st.REJECTED': 'Refusé',
  'st.SUSPENDED': 'Suspendu',
  'st.CLOSED': 'Fermé',
  'k.MERCHANT': 'Commerçant',
  'k.COURIER': 'Livreur',
};
export type Dict = typeof fr;

const ar: Dict = {
  tagline: 'متاجرك المفضلة، توصل إلى بابك',
  zones: 'تمارة · الرباط · سلا · القنيطرة',
  slogan: 'اطلب • اشترِ • استلم',
  heroTitle: 'سوقك المحلي',
  cod: 'الدفع عند الاستلام',
  login: 'تسجيل الدخول',
  logout: 'تسجيل الخروج',
  phone: 'رقم الهاتف',
  sendCode: 'إرسال الرمز',
  code: 'الرمز المرسل عبر SMS',
  verify: 'تأكيد',
  myApplications: 'ملفاتي',
  newMerchant: 'كن تاجرا شريكا',
  newCourier: 'كن موزعا',
  noApplication: 'لا يوجد أي ملف حاليا.',
  save: 'حفظ',
  submit: 'إرسال الملف',
  close: 'التخلي',
  documents: 'الوثائق المطلوبة',
  addDocument: 'إضافة وثيقة',
  remove: 'حذف',
  reviewerNote: 'رسالة من KHEddAR',
  missing: 'حقول ناقصة',
  back: 'رجوع',
  'f.legalName': 'الاسم القانوني',
  'f.displayNameFr': 'الاسم المعروض (بالفرنسية)',
  'f.displayNameAr': 'الاسم المعروض (بالعربية)',
  'f.storeAddress': 'عنوان المحل',
  'f.contactName': 'اسم المسؤول',
  'f.fullName': 'الاسم الكامل',
  'f.vehicle': 'وسيلة النقل',
  'f.zone': 'المنطقة',
  'st.DRAFT': 'مسودة',
  'st.SUBMITTED': 'مرسل',
  'st.UNDER_REVIEW': 'قيد الدراسة',
  'st.NEEDS_CORRECTION': 'يحتاج تصحيحا',
  'st.APPROVED': 'مقبول',
  'st.REJECTED': 'مرفوض',
  'st.SUSPENDED': 'موقوف',
  'st.CLOSED': 'مغلق',
  'k.MERCHANT': 'تاجر',
  'k.COURIER': 'موزع',
};

export type Lang = 'fr' | 'ar';
const Ctx = createContext<{ lang: Lang; t: Dict; rtl: boolean; setLang: (l: Lang) => void }>(null as never);

export function I18nProvider({ children }: { children: ReactNode }) {
  const initial: Lang = getLocales()[0]?.languageCode === 'ar' ? 'ar' : 'fr';
  const [lang, setLang] = useState<Lang>(initial);
  return <Ctx.Provider value={{ lang, t: lang === 'ar' ? ar : fr, rtl: lang === 'ar', setLang }}>{children}</Ctx.Provider>;
}

export const useI18n = () => useContext(Ctx);
