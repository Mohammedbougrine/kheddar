export * from './statuses';
export * from './money';
export * from './commerce';
export * from './photos';
export * from './company';

export const Role = { CUSTOMER: 'CUSTOMER', MERCHANT: 'MERCHANT', COURIER: 'COURIER', ADMIN: 'ADMIN', HUB: 'HUB' } as const;
export type Role = (typeof Role)[keyof typeof Role];

export const LOCALES = ['fr', 'ar'] as const;
export type Locale = (typeof LOCALES)[number];
export const RTL_LOCALES: Locale[] = ['ar'];

export const ZONES = ['TEMARA', 'RABAT', 'SALE', 'KENITRA'] as const;
export type Zone = (typeof ZONES)[number];
