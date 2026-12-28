'use client';

const RAW = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';
/** Accepte une adresse complète ou un simple nom d'hôte (fourni ainsi par Render). */
const BASE = (RAW.includes("://") ? RAW : `https://${RAW}`).trim().replace(/\/+$/, "");
const KEY = 'kheddar.token';

/** Messages techniques de l'API remplacés par une phrase compréhensible. */
const FRIENDLY: Record<string, string> = {
  Unauthorized: 'Vous n’êtes plus connecté (déconnexion ou changement de compte, peut-être dans un autre onglet). Reconnectez-vous pour continuer.',
  Forbidden: 'Ce compte n’a pas accès à cette page. Changez de compte pour continuer.',
};

export class ApiError extends Error {
  constructor(public status: number, public body: any) {
    const raw = typeof body?.message === 'string' ? body.message : Array.isArray(body?.message) ? body.message.join(', ') : `HTTP ${status}`;
    super(FRIENDLY[raw] ?? raw);
  }
}

export const token = {
  get: () => (typeof window === 'undefined' ? null : window.localStorage.getItem(KEY)),
  set: (t: string) => window.localStorage.setItem(KEY, t),
  clear: () => window.localStorage.removeItem(KEY),
};

/** Contenu du jeton (non vérifié côté client, pour l'affichage uniquement). */
export function session(): { sub: string; phone: string; roles: string[]; mfa?: boolean } | null {
  const t = token.get();
  if (!t) return null;
  try {
    const json = atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(decodeURIComponent(escape(json)));
  } catch {
    return null;
  }
}

/** Erreur réseau (« Failed to fetch ») : on indique l'adresse d'API utilisée pour faciliter le diagnostic. */
async function reach(base: string, path: string, run: () => Promise<Response>): Promise<Response> {
  try {
    return await run();
  } catch {
    throw new Error(`API injoignable : ${base}/v1${path.split('?')[0]}`);
  }
}

async function request(path: string, init: { method?: string; body?: unknown } = {}): Promise<Response> {
  const t = token.get();
  const res = await reach(BASE, path, () => fetch(`${BASE}/v1${path}`, {
    method: init.method ?? (init.body ? 'POST' : 'GET'),
    headers: { 'content-type': 'application/json', ...(t ? { authorization: `Bearer ${t}` } : {}) },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  }));
  if (!res.ok) throw new ApiError(res.status, await res.json().catch(() => null));
  return res;
}

export async function api<T = any>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  return (await (await request(path, init)).json().catch(() => null)) as T;
}

/** Contenu binaire d'un fichier servi par l'API. */
export async function apiFile(path: string): Promise<Uint8Array> {
  return new Uint8Array(await (await request(path)).arrayBuffer());
}

/** Envoi d'une pièce : lien signé, PUT direct vers le stockage, confirmation. */
export async function uploadDocument(applicationId: string, type: string, file: File) {
  const up = await api<{ storageKey: string; uploadUrl: string }>(`/partner-applications/${applicationId}/documents/upload-url`, {
    body: { type, contentType: file.type, size: file.size },
  });
  const put = await fetch(up.uploadUrl, { method: 'PUT', headers: { 'content-type': file.type }, body: file });
  if (!put.ok) throw new Error(`Envoi échoué (${put.status})`);
  return api(`/partner-applications/${applicationId}/documents`, { body: { type, storageKey: up.storageKey } });
}
