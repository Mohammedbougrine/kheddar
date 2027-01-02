/** Comptes entreprise (clients professionnels) : règles et textes communs à l'API, au site et à l'app mobile. */
export const COMPANY_STATUSES = ['PENDING', 'VERIFIED', 'NEEDS_CORRECTION'] as const;
export type CompanyStatus = (typeof COMPANY_STATUSES)[number];

/** ICE sans les espaces, points et tirets de présentation. */
export const normalizeIce = (v: string): string => v.replace(/[\s.-]/g, '');
/** Identifiant commun de l'entreprise : 15 chiffres (9 entreprise + 4 établissement + 2 contrôle). */
export const isIce = (v: string): boolean => /^\d{15}$/.test(v);
/**
 * Clé de contrôle : les 15 chiffres forment un multiple de 97. Une clé fausse signale presque toujours une faute de frappe ;
 * on avertit sans bloquer, la vérification finale revient à KHEddAR.
 */
export function iceKeyOk(ice: string): boolean {
  if (!isIce(ice)) return false;
  let rest = 0;
  for (const d of ice) rest = (rest * 10 + Number(d)) % 97;
  return rest === 0;
}

/** Champs du formulaire, dans l'ordre d'affichage. */
export const COMPANY_FIELDS = [
  { key: 'legalName', required: true, max: 160 },
  { key: 'ice', required: true, max: 24 },
  { key: 'headOffice', required: true, max: 300 },
  { key: 'city', required: true, max: 80 },
  { key: 'tradeRegister', required: false, max: 60 },
  { key: 'taxId', required: false, max: 30 },
  { key: 'contactName', required: true, max: 80 },
  { key: 'email', required: false, max: 160 },
] as const;
export type CompanyField = (typeof COMPANY_FIELDS)[number]['key'];

const fr = {
  title: 'Compte entreprise',
  intro: 'Vous achetez pour votre société, votre café, votre restaurant ou votre bureau ? Inscrivez votre entreprise.',
  introSteps: 'Votre numéro de téléphone sert de compte. Indiquez ensuite le nom, l’ICE et le siège de l’entreprise : KHEddAR vérifie ces informations.',
  start: 'Inscrire mon entreprise',
  legalName: 'Nom de l’entreprise (raison sociale)',
  ice: 'ICE (15 chiffres)',
  headOffice: 'Adresse du siège',
  city: 'Ville du siège',
  tradeRegister: 'Registre de commerce (RC)',
  taxId: 'Identifiant fiscal (IF)',
  contactName: 'Nom du responsable',
  email: 'E-mail',
  required: '* Champs obligatoires',
  iceLength: 'L’ICE doit contenir 15 chiffres.',
  iceKey: 'Cet ICE semble contenir une erreur. Vérifiez-le ; vous pouvez envoyer quand même s’il est exact.',
  submit: 'Envoyer l’inscription',
  save: 'Enregistrer les modifications',
  edit: 'Modifier',
  cancel: 'Annuler',
  editWarning: 'Après une modification, KHEddAR vérifie de nouveau les informations.',
  PENDING: 'En vérification',
  VERIFIED: 'Vérifiée',
  NEEDS_CORRECTION: 'À corriger',
  pendingHelp: 'Inscription reçue. KHEddAR vérifie les informations ; vous pouvez commander en attendant.',
  verifiedHelp: 'KHEddAR a vérifié les informations de votre entreprise.',
  correctionHelp: 'KHEddAR vous demande de corriger :',
};
export type CompanyText = typeof fr;

const ar: CompanyText = {
  title: 'حساب الشركة',
  intro: 'هل تشتري لشركتك أو مقهاك أو مطعمك أو مكتبك؟ سجّل شركتك.',
  introSteps: 'رقم هاتفك هو حسابك. أدخل بعد ذلك اسم الشركة ورقم التعريف الموحد (ICE) والمقر، وستتحقق KHEddAR من هذه المعلومات.',
  start: 'تسجيل شركتي',
  legalName: 'اسم الشركة (الاسم القانوني)',
  ice: 'التعريف الموحد للمقاولة ICE ‏(15 رقمًا)',
  headOffice: 'عنوان المقر',
  city: 'مدينة المقر',
  tradeRegister: 'السجل التجاري (RC)',
  taxId: 'التعريف الضريبي (IF)',
  contactName: 'اسم المسؤول',
  email: 'البريد الإلكتروني',
  required: '* حقول إلزامية',
  iceLength: 'يجب أن يتكون رقم ICE من 15 رقمًا.',
  iceKey: 'يبدو أن رقم ICE يحتوي على خطأ. تحقق منه، ويمكنك الإرسال إذا كان صحيحًا.',
  submit: 'إرسال التسجيل',
  save: 'حفظ التعديلات',
  edit: 'تعديل',
  cancel: 'إلغاء',
  editWarning: 'بعد أي تعديل، تتحقق KHEddAR من المعلومات من جديد.',
  PENDING: 'قيد التحقق',
  VERIFIED: 'تم التحقق',
  NEEDS_CORRECTION: 'تحتاج إلى تصحيح',
  pendingHelp: 'تم استلام التسجيل. تتحقق KHEddAR من المعلومات، ويمكنك الطلب في هذه الأثناء.',
  verifiedHelp: 'تحققت KHEddAR من معلومات شركتك.',
  correctionHelp: 'تطلب منك KHEddAR تصحيح ما يلي:',
};

export const companyText = (locale: string): CompanyText => (locale === 'ar' ? ar : fr);
