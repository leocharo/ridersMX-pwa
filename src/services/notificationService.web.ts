/**
 * Notificaciones para la versión PWA (navegador).
 * Usa la Notification API y el service worker (registration.showNotification),
 * que es lo que exige Chrome en Android. Los recordatorios se programan con
 * temporizadores, así que se muestran mientras la PWA esté abierta (en primer
 * o segundo plano); el navegador no permite programarlos con la app cerrada
 * sin un servidor de Web Push.
 */
import { supabase } from './supabase';
import { obtenerFechaRecordatorioEvento } from '../utils/eventoNotifications';

const PREFIJO_NOTIFICACION_EVENTO = 'evento-';
const PREFIJO_RACHA = 'racha-';
const ICONO = '/icons/icon-192.png';
// setTimeout no admite retrasos mayores a ~24.8 días.
const MAX_RETRASO_MS = 2_147_483_647;

interface EventoProgramable {
  id: string;
  titulo: string;
  fecha: string;
  hora: string | null;
  tipo: string | null;
  estado: string | null;
}

const programadas = new Map<string, ReturnType<typeof setTimeout>>();

const soportaNotificaciones = (): boolean =>
  typeof window !== 'undefined' && 'Notification' in window;

const tienePermiso = (): boolean =>
  soportaNotificaciones() && Notification.permission === 'granted';

const mostrarNotificacion = async (id: string, title: string, body: string) => {
  if (!tienePermiso()) return;
  const opciones: NotificationOptions = { body, icon: ICONO, badge: ICONO, tag: id };
  try {
    if ('serviceWorker' in navigator) {
      const registro = await navigator.serviceWorker.getRegistration();
      if (registro) {
        await registro.showNotification(title, opciones);
        return;
      }
    }
    new Notification(title, opciones);
  } catch (error) {
    console.warn('No se pudo mostrar la notificación web:', error);
  }
};

const cancelar = (id: string) => {
  const timer = programadas.get(id);
  if (timer) clearTimeout(timer);
  programadas.delete(id);
};

const programar = (id: string, fecha: Date, title: string, body: string) => {
  cancelar(id);
  const retraso = fecha.getTime() - Date.now();
  if (retraso <= 0 || retraso > MAX_RETRASO_MS) return;
  const timer = setTimeout(() => {
    programadas.delete(id);
    void mostrarNotificacion(id, title, body);
  }, retraso);
  programadas.set(id, timer);
};

const cancelarPorPrefijo = (prefijo: string) => {
  for (const id of [...programadas.keys()]) {
    if (id.startsWith(prefijo)) cancelar(id);
  }
};

export const solicitarPermisosNotificaciones = async (): Promise<boolean> => {
  if (!soportaNotificaciones()) return false;
  if (Notification.permission === 'granted') return true;
  if (Notification.permission === 'denied') return false;
  const resultado = await Notification.requestPermission();
  return resultado === 'granted';
};

export const limpiarNotificacionesRacha = async (): Promise<void> => {
  cancelarPorPrefijo(PREFIJO_RACHA);
};

export const limpiarNotificacionesEventos = async (): Promise<void> => {
  cancelarPorPrefijo(PREFIJO_NOTIFICACION_EVENTO);
};

export const obtenerTotalNotificacionesProgramadas = async (): Promise<number> => programadas.size;

export const programarNotificacionesEventos = async (userId: string): Promise<boolean> => {
  if (!tienePermiso()) return false;

  const hoy = new Date();
  const fechaHoy = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
  const { data: eventos, error } = await supabase
    .from('eventos')
    .select('id, titulo, fecha, hora, tipo, estado')
    .eq('perfil_id', userId)
    .eq('estado', 'Planeada')
    .gte('fecha', fechaHoy)
    .order('fecha', { ascending: true })
    .limit(100);

  if (error) throw error;

  await limpiarNotificacionesEventos();

  for (const evento of (eventos ?? []) as EventoProgramable[]) {
    if (!evento.hora) continue;
    const fechaRecordatorio = obtenerFechaRecordatorioEvento(evento.fecha, evento.hora);
    if (!fechaRecordatorio) continue;

    const esMantenimiento = evento.tipo === 'mantenimiento';
    programar(
      `${PREFIJO_NOTIFICACION_EVENTO}${evento.id}`,
      fechaRecordatorio,
      esMantenimiento ? 'Recordatorio de mantenimiento' : 'Tu rodada se acerca',
      `${evento.titulo} comienza en 30 minutos.`,
    );
  }

  return true;
};

export const programarNotificacionesRacha = async (
  completadoHoy: boolean,
  horaRecordatorio = '19:00',
  pedirPermiso = false,
): Promise<boolean> => {
  const [hora, minuto] = horaRecordatorio.split(':').map(Number);
  if (
    !Number.isInteger(hora) ||
    hora < 0 ||
    hora > 23 ||
    !Number.isInteger(minuto) ||
    minuto < 0 ||
    minuto > 59
  ) {
    throw new Error(`Hora de recordatorio no válida: ${horaRecordatorio}`);
  }

  const permitido = tienePermiso() || (pedirPermiso && await solicitarPermisosNotificaciones());
  if (!permitido) return false;

  await limpiarNotificacionesRacha();

  for (let i = 0; i < 7; i++) {
    if (i === 0 && completadoHoy) continue;

    const fechaRecordatorio = new Date();
    fechaRecordatorio.setDate(fechaRecordatorio.getDate() + i);
    fechaRecordatorio.setHours(hora, minuto, 0, 0);

    const minutosUrgencia = Math.min(hora * 60 + minuto + 180, 23 * 60 + 59);
    const fechaUrgencia = new Date(fechaRecordatorio);
    fechaUrgencia.setHours(Math.floor(minutosUrgencia / 60), minutosUrgencia % 60, 0, 0);

    programar(
      `${PREFIJO_RACHA}recordatorio-dia${i}`,
      fechaRecordatorio,
      '🏍️ RidersMX · Tu racha te espera',
      'Haz tu check-in de hoy y mantén vivo tu progreso.',
    );

    if (minutosUrgencia > hora * 60 + minuto) {
      programar(
        `${PREFIJO_RACHA}urgencia-dia${i}`,
        fechaUrgencia,
        '🔥 RidersMX · Último aviso del día',
        'Aún puedes completar tu check-in y conservar tu racha.',
      );
    }
  }
  return true;
};

export const notificarLimiteTiempoUso = async (minutos: number): Promise<boolean> => {
  const permitido = await solicitarPermisosNotificaciones();
  if (!permitido) return false;

  await mostrarNotificacion(
    'alerta-tiempo-uso',
    '⏱️ Límite de tiempo alcanzado',
    `Has superado tu límite de ${minutos} minutos de uso en la sesión de hoy.`,
  );
  return true;
};
