import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/** Adresse de l'API : EXPO_PUBLIC_API_URL, sinon app.json (10.0.2.2 = machine hôte depuis l'émulateur Android). */
const RAW = process.env.EXPO_PUBLIC_API_URL ?? (Constants.expoConfig?.extra?.apiUrl as string) ?? 'http://localhost:3001';
const BASE = (RAW.includes("://") ? RAW : `https://${RAW}`).trim().replace(/\/+$/, "");
const KEY = 'kheddar.token';

export class ApiError extends Error {
  constructor(public status: number, public body: any) {
    super(typeof body?.message === 'string' ? body.message : Array.isArray(body?.message) ? body.message.join(', ') : `HTTP ${status}`);
  }
}

/** Jeton stocké dans le trousseau sécurisé du téléphone (localStorage pour l'aperçu web). */
const web = Platform.OS === 'web';
export const token = {
  get: async () => (web ? globalThis.localStorage?.getItem(KEY) ?? null : SecureStore.getItemAsync(KEY)),
  set: async (t: string) => (web ? globalThis.localStorage?.setItem(KEY, t) : SecureStore.setItemAsync(KEY, t)),
  clear: async () => (web ? globalThis.localStorage?.removeItem(KEY) : SecureStore.deleteItemAsync(KEY)),
};

/** Contenu du jeton (non vérifié ici, pour l'affichage uniquement). */
export async function session(): Promise<{ sub: string; phone: string; roles: string[] } | null> {
  const t = await token.get();
  if (!t) return null;
  try {
    return JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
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

export async function api<T = any>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const t = await token.get();
  const res = await reach(BASE, path, () => fetch(`${BASE}/v1${path}`, {
    method: init.method ?? (init.body !== undefined ? 'POST' : 'GET'),
    headers: { 'content-type': 'application/json', ...(t ? { authorization: `Bearer ${t}` } : {}) },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  }));
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, body);
  return body as T;
}

/** Pièce : lien signé, envoi direct du fichier au stockage, confirmation. */
export async function uploadDocument(applicationId: string, type: string, file: { uri: string; mimeType: string; size: number }) {
  const up = await api<{ storageKey: string; uploadUrl: string }>(`/partner-applications/${applicationId}/documents/upload-url`, {
    body: { type, contentType: file.mimeType, size: file.size },
  });
  const blob = await (await fetch(file.uri)).blob();
  const put = await fetch(up.uploadUrl, { method: 'PUT', headers: { 'content-type': file.mimeType }, body: blob });
  if (!put.ok) throw new Error(`Envoi échoué (${put.status})`);
  return api(`/partner-applications/${applicationId}/documents`, { body: { type, storageKey: up.storageKey } });
}
