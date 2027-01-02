'use client';

import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react';

export function Button({ variant = 'primary', className = '', ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'accent' | 'secondary' | 'danger' }) {
  const styles = {
    primary: 'bg-brand-700 text-white hover:bg-brand-800',
    accent: 'bg-accent-500 text-brand-950 hover:bg-accent-400',
    secondary: 'border border-brand-700/30 bg-white text-brand-900 hover:bg-brand-50',
    danger: 'bg-red-700 text-white hover:bg-red-800',
  }[variant];
  return <button {...p} className={`min-h-11 rounded-xl px-4 py-2 text-sm font-semibold transition-colors disabled:opacity-50 ${styles} ${className}`} />;
}

export function Field({ label, ...p }: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-slate-700">{label}</span>
      <input {...p} className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20 disabled:bg-slate-100" />
    </label>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm ${className}`}>{children}</div>;
}

const STATUS_COLORS: Record<string, string> = {
  DRAFT: 'bg-slate-100 text-slate-700',
  SUBMITTED: 'bg-sky-100 text-sky-800',
  UNDER_REVIEW: 'bg-amber-100 text-amber-800',
  NEEDS_CORRECTION: 'bg-orange-100 text-orange-800',
  APPROVED: 'bg-brand-100 text-brand-800',
  REJECTED: 'bg-red-100 text-red-800',
  SUSPENDED: 'bg-red-100 text-red-800',
  CLOSED: 'bg-slate-100 text-slate-500',
  PENDING: 'bg-amber-100 text-amber-800',
  VERIFIED: 'bg-brand-100 text-brand-800',
};

export function StatusBadge({ status, label }: { status: string; label: string }) {
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_COLORS[status] ?? ''}`}>{label}</span>;
}

export function ErrorText({ error }: { error: string | null }) {
  return error ? <p role="alert" className="text-sm text-red-700">{error}</p> : null;
}
