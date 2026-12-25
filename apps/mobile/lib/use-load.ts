import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';

/** Lecture d'une ressource de l'API : données, erreur, rechargement. `path` null = rien à charger. */
export function useLoad<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(!!path);
  const latest = useRef(0);
  const reload = useCallback(async () => {
    if (!path) return;
    const id = ++latest.current; // une réponse dépassée (recherche suivante) est ignorée
    setLoading(true);
    try {
      const r = await api<T>(path);
      if (id === latest.current) { setData(r); setError(null); }
    } catch (e) {
      if (id === latest.current) setError(e);
    } finally {
      if (id === latest.current) setLoading(false);
    }
  }, [path]);
  useEffect(() => {
    setData(null);
    setError(null);
    reload();
    return () => { latest.current++; };
  }, [reload]);
  return { data, setData, error, loading, reload };
}
