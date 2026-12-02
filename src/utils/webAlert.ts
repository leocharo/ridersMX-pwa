/**
 * PWA: en react-native-web `Alert.alert` no hace nada, así que los mensajes
 * de la app no se veían en el navegador. Este archivo lo reemplaza en web por:
 * - Avisos flotantes (barras tipo "toast") para mensajes informativos o de error.
 * - Una ventana de confirmación con diseño propio cuando hay dos o más botones.
 * También traduce al español los errores más comunes de Supabase.
 */
import { Alert, Platform } from 'react-native';
import type { AlertButton } from 'react-native';

export type TipoAviso = 'exito' | 'error' | 'aviso' | 'info';

const COLORES: Record<TipoAviso, { barra: string; icono: string }> = {
  exito: { barra: '#16a34a', icono: '✓' },
  error: { barra: '#dc2626', icono: '!' },
  aviso: { barra: '#d97706', icono: '!' },
  info: { barra: '#2563eb', icono: 'i' },
};

const TRADUCCIONES: [RegExp, string][] = [
  [/invalid login credentials/i, 'Correo o contraseña incorrectos. Verifica tus datos e inténtalo de nuevo.'],
  [/email not confirmed/i, 'Tu correo aún no está confirmado. Revisa tu bandeja de entrada.'],
  [/user already registered|already been registered|user_already_exists/i, 'Ese correo ya está registrado. Inicia sesión o usa otro correo.'],
  [/password should be at least (\d+)/i, 'La contraseña debe tener al menos $1 caracteres.'],
  [/unable to validate email address|invalid email/i, 'El correo electrónico no es válido.'],
  [/email rate limit exceeded|rate limit/i, 'Hiciste demasiados intentos. Espera unos minutos e inténtalo de nuevo.'],
  [/failed to fetch|network ?error|networkerror/i, 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.'],
  [/jwt expired|auth session missing/i, 'Tu sesión expiró. Vuelve a iniciar sesión.'],
  [/new password should be different/i, 'La nueva contraseña debe ser diferente a la actual.'],
];

export function traducirMensaje(texto: string): string {
  for (const [patron, reemplazo] of TRADUCCIONES) {
    const m = texto.match(patron);
    if (m) return reemplazo.replace('$1', m[1] ?? '');
  }
  return texto;
}

function detectarTipo(titulo: string, mensaje: string): TipoAviso {
  const t = `${titulo} ${mensaje}`.toLowerCase();
  if (/error|no se pudo|inválid|invalid|incorrect|fall[óo]|denegad|obligatori|requerid|ya está registrado|expiró|no hay conexión/.test(t)) return 'error';
  if (/éxito|exito|listo|guardad|correctamente|cread[oa]|enviad[oa]|actualizad|eliminad|bienvenid|registrad|cerrad[oa]/.test(t)) return 'exito';
  if (/atenci[óo]n|aviso|advertencia|cuidado|l[íi]mite|permiso|demasiados/.test(t)) return 'aviso';
  return 'info';
}

function estilos() {
  if (document.getElementById('rmx-avisos-css')) return;
  const css = document.createElement('style');
  css.id = 'rmx-avisos-css';
  css.textContent = `
  #rmx-avisos{position:fixed;top:76px;right:20px;z-index:20000;display:flex;flex-direction:column;gap:10px;width:380px;max-width:calc(100vw - 32px);pointer-events:none;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif}
  @media (max-width:600px){#rmx-avisos{left:16px;right:16px;top:12px;width:auto}}
  .rmx-aviso{pointer-events:auto;display:flex;gap:12px;align-items:flex-start;background:#fff;border-radius:12px;box-shadow:0 12px 32px rgba(15,23,42,.18);border-left:5px solid;padding:14px 14px 16px 12px;animation:rmx-entra .25s ease-out;position:relative;overflow:hidden}
  .rmx-aviso.sale{animation:rmx-sale .2s ease-in forwards}
  .rmx-ico{flex:none;width:26px;height:26px;border-radius:50%;color:#fff;font-weight:800;font-size:14px;display:flex;align-items:center;justify-content:center}
  .rmx-txt{flex:1;min-width:0}
  .rmx-tit{font-weight:700;font-size:15px;color:#0f172a;margin-bottom:2px}
  .rmx-msg{font-size:14px;color:#334155;line-height:1.4;white-space:pre-line}
  .rmx-x{flex:none;border:0;background:transparent;color:#64748b;font-size:20px;line-height:1;cursor:pointer;padding:0 2px}
  .rmx-x:hover{color:#0f172a}
  .rmx-prog{position:absolute;left:0;bottom:0;height:3px;opacity:.5;animation:rmx-prog linear forwards}
  @keyframes rmx-entra{from{opacity:0;transform:translateX(30px)}to{opacity:1;transform:none}}
  @keyframes rmx-sale{to{opacity:0;transform:translateX(30px)}}
  @keyframes rmx-prog{from{width:100%}to{width:0}}
  #rmx-modal{position:fixed;inset:0;z-index:20001;background:rgba(15,23,42,.55);display:flex;align-items:center;justify-content:center;padding:20px;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;animation:rmx-fade .15s ease-out}
  @keyframes rmx-fade{from{opacity:0}to{opacity:1}}
  .rmx-caja{background:#fff;border-radius:16px;max-width:420px;width:100%;padding:24px;box-shadow:0 24px 60px rgba(0,0,0,.3)}
  .rmx-caja h3{margin:0 0 8px;font-size:19px;color:#0f172a}
  .rmx-caja p{margin:0 0 20px;font-size:15px;color:#475569;line-height:1.5;white-space:pre-line}
  .rmx-botones{display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap}
  .rmx-btn{border:1px solid #cbd5e1;background:#fff;color:#0f172a;border-radius:10px;padding:10px 18px;font-size:15px;font-weight:600;cursor:pointer;font-family:inherit}
  .rmx-btn:hover{background:#f1f5f9}
  .rmx-btn.pri{background:#2563eb;border-color:#2563eb;color:#fff}
  .rmx-btn.pri:hover{background:#1d4ed8}
  .rmx-btn.peligro{background:#dc2626;border-color:#dc2626;color:#fff}
  .rmx-btn.peligro:hover{background:#b91c1c}`;
  document.head.appendChild(css);
}

/** Muestra una barra flotante (toast) que se cierra sola. */
export function mostrarAviso(titulo: string, mensaje = '', tipo?: TipoAviso, duracion = 5000) {
  if (typeof document === 'undefined') return;
  estilos();
  mensaje = traducirMensaje(mensaje);
  titulo = traducirMensaje(titulo);
  const t = tipo ?? detectarTipo(titulo, mensaje);
  const c = COLORES[t];

  let cont = document.getElementById('rmx-avisos');
  if (!cont) {
    cont = document.createElement('div');
    cont.id = 'rmx-avisos';
    cont.setAttribute('role', 'status');
    cont.setAttribute('aria-live', 'polite');
    document.body.appendChild(cont);
  }

  const el = document.createElement('div');
  el.className = 'rmx-aviso';
  el.style.borderLeftColor = c.barra;
  el.innerHTML =
    '<div class="rmx-ico"></div><div class="rmx-txt"><div class="rmx-tit"></div><div class="rmx-msg"></div></div>' +
    '<button class="rmx-x" aria-label="Cerrar aviso">×</button><div class="rmx-prog"></div>';
  const ico = el.querySelector('.rmx-ico') as HTMLElement;
  ico.style.background = c.barra;
  ico.textContent = c.icono;
  (el.querySelector('.rmx-tit') as HTMLElement).textContent = titulo;
  const msg = el.querySelector('.rmx-msg') as HTMLElement;
  if (mensaje && mensaje !== titulo) msg.textContent = mensaje;
  else msg.remove();
  const prog = el.querySelector('.rmx-prog') as HTMLElement;
  prog.style.background = c.barra;
  prog.style.animationDuration = `${duracion}ms`;

  const cerrar = () => {
    if (!el.isConnected) return;
    el.classList.add('sale');
    setTimeout(() => el.remove(), 200);
  };
  (el.querySelector('.rmx-x') as HTMLElement).onclick = cerrar;
  cont.appendChild(el);
  while (cont.children.length > 4) cont.firstElementChild?.remove();
  setTimeout(cerrar, duracion);
}

type BotonConfirmar = { texto: string; estilo?: 'cancel' | 'default' | 'destructive'; alPresionar?: () => void };

/** Ventana de confirmación con diseño propio. Devuelve el índice del botón elegido. */
export function confirmarDialogo(titulo: string, mensaje: string, botones: BotonConfirmar[]): Promise<number> {
  estilos();
  return new Promise((resolve) => {
    document.getElementById('rmx-modal')?.remove();
    const fondo = document.createElement('div');
    fondo.id = 'rmx-modal';
    fondo.setAttribute('role', 'dialog');
    fondo.setAttribute('aria-modal', 'true');
    const caja = document.createElement('div');
    caja.className = 'rmx-caja';
    const h = document.createElement('h3');
    h.textContent = traducirMensaje(titulo);
    caja.appendChild(h);
    if (mensaje) {
      const p = document.createElement('p');
      p.textContent = traducirMensaje(mensaje);
      caja.appendChild(p);
    }
    const fila = document.createElement('div');
    fila.className = 'rmx-botones';
    const iCancelar = Math.max(0, botones.findIndex((b) => b.estilo === 'cancel'));
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') elegir(iCancelar);
    };
    const elegir = (i: number) => {
      fondo.remove();
      document.removeEventListener('keydown', tecla);
      botones[i]?.alPresionar?.();
      resolve(i);
    };
    botones.forEach((b, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = b.texto;
      btn.className = 'rmx-btn' + (b.estilo === 'destructive' ? ' peligro' : b.estilo === 'cancel' ? '' : ' pri');
      btn.onclick = () => elegir(i);
      fila.appendChild(btn);
    });
    caja.appendChild(fila);
    fondo.appendChild(caja);
    fondo.onclick = (e) => {
      if (e.target === fondo) elegir(iCancelar);
    };
    document.addEventListener('keydown', tecla);
    document.body.appendChild(fondo);
    (fila.lastElementChild as HTMLElement | null)?.focus();
  });
}

if (Platform.OS === 'web' && typeof window !== 'undefined') {
  Alert.alert = (title: string, message?: string, buttons?: AlertButton[]) => {
    const lista = buttons ?? [];

    if (lista.length <= 1) {
      mostrarAviso(title, message ?? '');
      lista[0]?.onPress?.();
      return;
    }

    void confirmarDialogo(
      title,
      message ?? '',
      lista.map((b) => ({
        texto: b.text ?? 'Aceptar',
        estilo: (b.style as BotonConfirmar['estilo']) ?? 'default',
        alPresionar: () => b.onPress?.(),
      })),
    );
  };

  // Los window.alert sueltos de la app también se muestran como barra flotante.
  window.alert = (mensaje?: any) => mostrarAviso(String(mensaje ?? ''), '');
}
