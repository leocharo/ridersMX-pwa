/**
 * PWA: avisos del sistema (Notification API) y recordatorios locales.
 * Los recordatorios se guardan en localStorage y se vuelven a programar cada vez
 * que se abre la página; si la hora pasó con la página cerrada, se muestran al abrirla.
 */
import { mostrarAviso, type TipoAviso } from './webAlert';

const ICONO = '/icons/icon-192.png';
const CLAVE = 'rmx-recordatorios';
const MAX_RETRASO_MS = 2_147_483_647;
const timers = new Map<string, ReturnType<typeof setTimeout>>();

type Recordatorio = { id: string; cuando: number; titulo: string; cuerpo: string };

export async function pedirPermisoNotificaciones(): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission === 'granted') return true;
  if (Notification.permission === 'denied') return false;
  try {
    return (await Notification.requestPermission()) === 'granted';
  } catch {
    return false;
  }
}

/** Muestra el aviso del sistema operativo (si hay permiso) y además la barra flotante. */
export async function notificar(titulo: string, cuerpo: string, opciones: { tag?: string; tipo?: TipoAviso; soloSistema?: boolean } = {}) {
  if (!opciones.soloSistema) mostrarAviso(titulo, cuerpo, opciones.tipo ?? 'info', 7000);
  if (typeof window === 'undefined' || !('Notification' in window) || Notification.permission !== 'granted') return;
  const o: NotificationOptions = { body: cuerpo, icon: ICONO, badge: ICONO, tag: opciones.tag };
  try {
    const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
    if (reg) await reg.showNotification(titulo, o);
    else new Notification(titulo, o);
  } catch (e) {
    console.warn('No se pudo mostrar la notificación del sistema:', e);
  }
}

function leer(): Recordatorio[] {
  try {
    return JSON.parse(localStorage.getItem(CLAVE) || '[]');
  } catch {
    return [];
  }
}

function guardar(lista: Recordatorio[]) {
  localStorage.setItem(CLAVE, JSON.stringify(lista));
}

function armar(r: Recordatorio) {
  const previo = timers.get(r.id);
  if (previo) clearTimeout(previo);
  const retraso = r.cuando - Date.now();
  if (retraso > MAX_RETRASO_MS) return;
  timers.set(
    r.id,
    setTimeout(() => {
      timers.delete(r.id);
      guardar(leer().filter((x) => x.id !== r.id));
      void notificar(r.titulo, r.cuerpo, { tag: r.id, tipo: 'aviso' });
    }, Math.max(0, retraso)),
  );
}

export function programarRecordatorio(id: string, cuando: Date, titulo: string, cuerpo: string) {
  const r: Recordatorio = { id, cuando: cuando.getTime(), titulo, cuerpo };
  guardar([...leer().filter((x) => x.id !== id), r]);
  armar(r);
}

export function cancelarRecordatorio(id: string) {
  const t = timers.get(id);
  if (t) clearTimeout(t);
  timers.delete(id);
  guardar(leer().filter((x) => x.id !== id));
}

/** Se llama al abrir la app: vuelve a programar los recordatorios pendientes. */
export function rearmarRecordatorios() {
  if (typeof window === 'undefined') return;
  const ahora = Date.now();
  // Se descartan los que vencieron hace más de 2 días.
  const vigentes = leer().filter((r) => r.cuando > ahora - 2 * 86_400_000);
  guardar(vigentes);
  vigentes.forEach(armar);
}
