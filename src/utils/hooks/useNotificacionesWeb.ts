// PWA: notificaciones dentro de la app (tabla "notificaciones" de Supabase).
// Escucha en tiempo real y, como respaldo, revisa cada 30 s. Cada notificación nueva
// se anuncia una sola vez con barra flotante + aviso del sistema.
import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../../services/supabase';
import { notificar } from '../webNotificar';

export type NotificacionApp = {
  id: string;
  tipo: string;
  titulo: string;
  mensaje: string | null;
  publicacion_id: string | null;
  leida: boolean;
  created_at: string;
};

const CLAVE_ANUNCIADAS = 'rmx-notif-anunciadas';

function leerAnunciadas(): string[] {
  try {
    return JSON.parse(localStorage.getItem(CLAVE_ANUNCIADAS) || '[]');
  } catch {
    return [];
  }
}

export function useNotificacionesWeb(activo: boolean) {
  const [lista, setLista] = useState<NotificacionApp[]>([]);
  const [uid, setUid] = useState<string | null>(null);
  const disponible = useRef(true);

  // Usuario actual (y cambios de sesión).
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setUid(data.session?.user.id ?? null));
    const { data } = supabase.auth.onAuthStateChange((_e, sesion) => setUid(sesion?.user.id ?? null));
    return () => data.subscription.unsubscribe();
  }, []);

  const anunciar = useCallback((nuevas: NotificacionApp[]) => {
    const vistas = leerAnunciadas();
    const porAnunciar = nuevas.filter((n) => !n.leida && !vistas.includes(n.id));
    porAnunciar.slice(0, 3).forEach((n) => {
      void notificar(n.titulo, n.mensaje ?? '', { tag: 'notif-' + n.id, tipo: n.tipo === 'puja' ? 'exito' : 'info' });
    });
    if (porAnunciar.length > 0) {
      localStorage.setItem(CLAVE_ANUNCIADAS, JSON.stringify([...vistas, ...porAnunciar.map((n) => n.id)].slice(-200)));
    }
  }, []);

  const cargar = useCallback(async () => {
    if (!uid || !disponible.current) return;
    const { data, error } = await supabase
      .from('notificaciones')
      .select('id,tipo,titulo,mensaje,publicacion_id,leida,created_at')
      .eq('perfil_id', uid)
      .order('created_at', { ascending: false })
      .limit(20);
    if (error) {
      // Si la tabla aún no existe (falta el script SQL), se desactiva sin molestar.
      if (/does not exist|could not find|schema cache|42P01|PGRST205/i.test(`${error.code} ${error.message}`)) {
        disponible.current = false;
      }
      return;
    }
    const filas = (data ?? []) as NotificacionApp[];
    setLista(filas);
    anunciar(filas);
  }, [uid, anunciar]);

  useEffect(() => {
    if (!activo || !uid) {
      setLista([]);
      return;
    }
    disponible.current = true;
    void cargar();
    const intervalo = setInterval(() => void cargar(), 30_000);
    const canal = supabase
      .channel('notificaciones-' + uid)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notificaciones', filter: `perfil_id=eq.${uid}` },
        () => void cargar(),
      )
      .subscribe();
    return () => {
      clearInterval(intervalo);
      void supabase.removeChannel(canal);
    };
  }, [activo, uid, cargar]);

  const marcarLeida = useCallback(async (id: string) => {
    setLista((l) => l.map((n) => (n.id === id ? { ...n, leida: true } : n)));
    await supabase.from('notificaciones').update({ leida: true }).eq('id', id);
  }, []);

  const marcarTodas = useCallback(async () => {
    if (!uid) return;
    setLista((l) => l.map((n) => ({ ...n, leida: true })));
    await supabase.from('notificaciones').update({ leida: true }).eq('perfil_id', uid).eq('leida', false);
  }, [uid]);

  return { lista, noLeidas: lista.filter((n) => !n.leida).length, marcarLeida, marcarTodas };
}
