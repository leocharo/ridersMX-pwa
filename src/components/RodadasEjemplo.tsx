// RodadasEjemplo.tsx - Solo para la versión web (PWA).
// Sección de Inicio con ejemplos de rodadas que organiza la comunidad.
// Cada tarjeta tiene una ilustración del lugar y al hacer clic abre el detalle.
import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, Pressable, Image, Modal, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../assets/theme/ThemeContext';
import { navigate } from '../utils/helper/navigationRef';
import { supabase } from '../services/supabase';
import { mostrarAviso } from '../utils/webAlert';
import {
  cancelarRecordatorio,
  notificar,
  pedirPermisoNotificaciones,
  programarRecordatorio,
} from '../utils/webNotificar';

// Las asistencias se guardan en Supabase (tabla rodadas_asistencias) para que se vean
// en cualquier cuenta y dispositivo. Si la tabla aún no existe, se usa el navegador.
const claveLocal = (uid: string | null) => `rmx-asistencias-${uid ?? 'anonimo'}`;
const leerLocal = (uid: string | null): string[] => {
  try {
    return JSON.parse(localStorage.getItem(claveLocal(uid)) || '[]');
  } catch {
    return [];
  }
};
const tablaFaltante = (e: { code?: string; message?: string }) =>
  /does not exist|could not find|schema cache|42P01|PGRST205/i.test(`${e.code} ${e.message}`);

// Próxima fecha de la rodada (al menos 25 h después para poder avisar un día antes).
function proximaFecha(dia: number, hora: string): Date {
  const [h, m] = hora.split(':').map(Number);
  const f = new Date();
  f.setHours(h, m, 0, 0);
  f.setDate(f.getDate() + ((dia - f.getDay() + 7) % 7));
  while (f.getTime() - Date.now() < 25 * 3_600_000) f.setDate(f.getDate() + 7);
  return f;
}

const formatoFecha = (f: Date) =>
  f.toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' }) +
  ' a las ' +
  f.toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' });

const idRecordatorio = (titulo: string) => 'rodada-' + titulo.toLowerCase().replace(/[^a-z0-9]+/g, '-');

function programarAviso(r: Rodada) {
  const fecha = proximaFecha(r.dia, r.hora);
  programarRecordatorio(
    idRecordatorio(r.titulo),
    new Date(fecha.getTime() - 24 * 3_600_000),
    `Mañana es "${r.titulo}" 🏍️`,
    `Salida: ${r.lugar} · ${formatoFecha(fecha)} · Revisa tu moto y lleva tu equipo.`,
  );
}

type IconName = React.ComponentProps<typeof Ionicons>['name'];
type Escena = 'bosque' | 'lago' | 'ciudad' | 'pueblo' | 'curvas' | 'causa';

type Rodada = {
  titulo: string;
  lugar: string;
  cuando: string;
  km: number;
  duracion: string;
  nivel: string;
  organiza: string;
  icono: IconName;
  color: string;
  escena: Escena;
  dia: number; // 0 = domingo ... 6 = sábado
  hora: string;
  asistentes: number;
  descripcion: string;
  itinerario: string[];
  recomendaciones: string[];
};

const RODADAS: Rodada[] = [
  {
    titulo: 'Rodada a La Marquesa',
    lugar: 'Ángel de la Independencia, CDMX',
    cuando: 'Domingo · 7:00 a. m.',
    km: 45,
    duracion: '4 horas (con desayuno)',
    nivel: 'Principiante',
    organiza: 'Riders CDMX Poniente',
    icono: 'leaf-outline',
    color: '#059669',
    escena: 'bosque',
    dia: 0, hora: '07:00', asistentes: 18,
    descripcion: 'Salida tranquila por la carretera México–Toluca hasta el Parque Nacional La Marquesa. Ideal para quienes empiezan a rodar en grupo.',
    itinerario: ['7:00 Reunión y revisión de motos', '7:30 Salida por Paseo de la Reforma', '8:30 Desayuno en La Marquesa', '10:30 Regreso a CDMX'],
    recomendaciones: ['Chamarra: hace frío temprano', 'Tanque lleno antes de salir', 'Rodar en formación escalonada'],
  },
  {
    titulo: 'Ruta a Valle de Bravo',
    lugar: 'Toluca, Estado de México',
    cuando: 'Sábado · 8:00 a. m.',
    km: 150,
    duracion: 'Día completo',
    nivel: 'Intermedio',
    organiza: 'Moto Club Toluca',
    icono: 'water-outline',
    color: '#0369a1',
    escena: 'lago',
    dia: 6, hora: '08:00', asistentes: 12,
    descripcion: 'Carretera con curvas entre bosque, parada en el mirador de la presa y comida a la orilla del lago.',
    itinerario: ['8:00 Salida de Toluca', '9:30 Mirador La Peña', '11:00 Recorrido por el pueblo', '14:00 Comida en el embarcadero', '17:00 Regreso'],
    recomendaciones: ['Experiencia en curvas', 'Impermeable por lluvia en la sierra', 'Llevar efectivo para casetas'],
  },
  {
    titulo: 'Rodada nocturna por Reforma',
    lugar: 'Monumento a la Revolución, CDMX',
    cuando: 'Viernes · 9:00 p. m.',
    km: 25,
    duracion: '2 horas',
    nivel: 'Todos',
    organiza: 'Comunidad RidersMX',
    icono: 'moon-outline',
    color: '#7c3aed',
    escena: 'ciudad',
    dia: 5, hora: '21:00', asistentes: 35,
    descripcion: 'Recorrido urbano a velocidad moderada por Reforma, Centro Histórico y Chapultepec, con parada para cenar tacos.',
    itinerario: ['21:00 Reunión en el Monumento', '21:30 Reforma y Centro Histórico', '22:30 Tacos en la Roma', '23:00 Fin de la rodada'],
    recomendaciones: ['Chaleco o ropa reflejante', 'Luces revisadas', 'Respetar semáforos y al grupo'],
  },
  {
    titulo: 'Ruta a Tepoztlán',
    lugar: 'Caseta de Tlalpan, CDMX',
    cuando: 'Sábado · 7:30 a. m.',
    km: 80,
    duracion: '6 horas',
    nivel: 'Intermedio',
    organiza: 'Riders del Sur',
    icono: 'trail-sign-outline',
    color: '#b45309',
    escena: 'pueblo',
    dia: 6, hora: '07:30', asistentes: 15,
    descripcion: 'Autopista a Cuernavaca y bajada al pueblo mágico de Tepoztlán, con vista al cerro del Tepozteco y visita al mercado.',
    itinerario: ['7:30 Caseta de Tlalpan', '8:15 Parada técnica en Tres Marías', '9:30 Llegada a Tepoztlán', '13:00 Comida y regreso'],
    recomendaciones: ['Cuidado con la neblina en Tres Marías', 'Protector solar', 'Estacionar en grupo'],
  },
  {
    titulo: 'Espinazo del Diablo',
    lugar: 'Durango, Durango',
    cuando: 'Fin de semana largo · 6:00 a. m.',
    km: 300,
    duracion: '2 días',
    nivel: 'Avanzado',
    organiza: 'Club Duranguense de Moto',
    icono: 'flash-outline',
    color: '#dc2626',
    escena: 'curvas',
    dia: 6, hora: '06:00', asistentes: 8,
    descripcion: 'La carretera de curvas más famosa del país, de Durango a Mazatlán por la Sierra Madre Occidental. Paisajes de barrancas impresionantes.',
    itinerario: ['Día 1: Durango → El Salto → Mirador del Espinazo', 'Noche en Concordia', 'Día 2: Bajada a Mazatlán y regreso por la autopista'],
    recomendaciones: ['Solo pilotos con experiencia', 'Llantas y frenos en buen estado', 'Cargar herramienta y kit de ponchaduras'],
  },
  {
    titulo: 'Rodada con causa',
    lugar: 'Glorieta Minerva, Guadalajara',
    cuando: 'Domingo · 10:00 a. m.',
    km: 30,
    duracion: '3 horas',
    nivel: 'Todos',
    organiza: 'Riders Tapatíos',
    icono: 'heart-outline',
    color: '#db2777',
    escena: 'causa',
    dia: 0, hora: '10:00', asistentes: 42,
    descripcion: 'Rodada familiar para recolectar juguetes y llevarlos a una casa hogar. Cada rider lleva al menos un juguete nuevo.',
    itinerario: ['10:00 Reunión en la Minerva', '10:30 Desfile por avenida Vallarta', '11:30 Entrega de juguetes', '12:30 Convivio'],
    recomendaciones: ['Juguete nuevo sin envolver', 'Ropa cómoda y casco certificado', 'Invita a tu familia'],
  },
];

// Ilustraciones SVG de cada lugar (no requieren descargar imágenes).
function ilustracion(escena: Escena): string {
  const motos = `<g transform="translate(250 205)"><circle cx="0" cy="0" r="9" fill="#111827"/><circle cx="30" cy="0" r="9" fill="#111827"/><path d="M0 0 L12 -14 L24 -14 L30 0" stroke="#111827" stroke-width="4" fill="none"/><circle cx="18" cy="-22" r="6" fill="#ef4444"/></g>`;
  const escenas: Record<Escena, string> = {
    bosque: `<defs><linearGradient id="c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bae6fd"/><stop offset="1" stop-color="#ecfccb"/></linearGradient></defs>
      <rect width="400" height="240" fill="url(#c)"/><circle cx="320" cy="55" r="24" fill="#fde047"/>
      <path d="M0 150 L70 80 L140 140 L210 70 L290 135 L360 85 L400 120 L400 240 L0 240Z" fill="#4d7c0f"/>
      <path d="M0 175 L80 130 L170 170 L260 125 L400 165 L400 240 L0 240Z" fill="#3f6212"/>
      ${[30, 70, 110, 330, 370].map((x) => `<path d="M${x} 200 L${x + 14} 150 L${x + 28} 200Z" fill="#14532d"/>`).join('')}
      <path d="M150 240 Q200 200 250 195 L290 195 Q250 205 230 240Z" fill="#57534e"/>`,
    lago: `<defs><linearGradient id="c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fcd34d"/><stop offset="1" stop-color="#fde68a"/></linearGradient></defs>
      <rect width="400" height="240" fill="url(#c)"/><circle cx="200" cy="120" r="34" fill="#fb923c"/>
      <path d="M0 130 L60 80 L120 120 L190 60 L260 115 L330 75 L400 115 L400 150 L0 150Z" fill="#166534"/>
      <rect y="140" width="400" height="100" fill="#0ea5e9"/>
      <path d="M40 165 h60 M150 180 h90 M280 165 h70 M90 200 h50 M260 205 h60" stroke="#bae6fd" stroke-width="3"/>
      <path d="M300 160 l30 0 l-6 10 l-18 0z" fill="#fff"/><path d="M315 160 L315 140 L328 158Z" fill="#f8fafc"/>`,
    ciudad: `<rect width="400" height="240" fill="#1e1b4b"/>
      ${Array.from({ length: 22 }, (_, i) => `<circle cx="${(i * 73) % 400}" cy="${(i * 37) % 90 + 8}" r="1.6" fill="#fff"/>`).join('')}
      <circle cx="330" cy="45" r="18" fill="#fef3c7"/>
      ${[[0, 110, 50], [50, 80, 40], [90, 120, 55], [145, 60, 35], [180, 95, 50], [230, 70, 45], [275, 115, 40], [315, 85, 50], [365, 100, 35]]
        .map(([x, y, w]) => `<rect x="${x}" y="${y}" width="${w}" height="${240 - y}" fill="#312e81"/>` +
          Array.from({ length: 6 }, (_, k) => `<rect x="${x + 8 + (k % 2) * 16}" y="${y + 12 + Math.floor(k / 2) * 22}" width="8" height="10" fill="#fde047" opacity="${k % 3 ? 0.9 : 0.4}"/>`).join(''))
        .join('')}
      <rect y="205" width="400" height="35" fill="#0f172a"/><path d="M0 222 H400" stroke="#facc15" stroke-width="3" stroke-dasharray="18 14"/>
      <path d="M170 18 L176 10 L182 18 L178 18 L178 30 L174 30 L174 18Z" fill="#fbbf24"/>`,
    pueblo: `<defs><linearGradient id="c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7dd3fc"/><stop offset="1" stop-color="#e0f2fe"/></linearGradient></defs>
      <rect width="400" height="240" fill="url(#c)"/>
      <path d="M0 150 L40 90 L60 110 L90 40 L120 95 L150 60 L190 120 L230 70 L260 100 L300 50 L340 110 L400 90 L400 240 L0 240Z" fill="#a16207"/>
      <path d="M0 170 L100 150 L200 165 L300 145 L400 160 L400 240 L0 240Z" fill="#65a30d"/>
      ${[40, 100, 160, 290, 340].map((x, i) => `<rect x="${x}" y="${170 + (i % 2) * 8}" width="34" height="26" fill="#fef3c7"/><path d="M${x - 4} ${170 + (i % 2) * 8} L${x + 17} ${155 + (i % 2) * 8} L${x + 38} ${170 + (i % 2) * 8}Z" fill="#b91c1c"/>`).join('')}
      <rect x="212" y="140" width="40" height="56" fill="#fde68a"/><rect x="224" y="112" width="16" height="30" fill="#fde68a"/><path d="M220 112 L232 96 L244 112Z" fill="#b45309"/><circle cx="232" cy="160" r="7" fill="#78350f"/>`,
    curvas: `<defs><linearGradient id="c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fca5a5"/><stop offset="1" stop-color="#fed7aa"/></linearGradient></defs>
      <rect width="400" height="240" fill="url(#c)"/><circle cx="80" cy="60" r="26" fill="#fff7ed"/>
      <path d="M0 110 L50 70 L110 120 L170 50 L240 110 L310 60 L400 100 L400 240 L0 240Z" fill="#9a3412"/>
      <path d="M0 150 L90 115 L180 160 L270 110 L400 150 L400 240 L0 240Z" fill="#7c2d12"/>
      <path d="M-10 240 C 60 200, 20 180, 120 170 S 260 200, 200 150 S 330 120, 410 130" stroke="#44403c" stroke-width="18" fill="none"/>
      <path d="M-10 240 C 60 200, 20 180, 120 170 S 260 200, 200 150 S 330 120, 410 130" stroke="#fde047" stroke-width="2" stroke-dasharray="10 8" fill="none"/>`,
    causa: `<defs><linearGradient id="c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbcfe8"/><stop offset="1" stop-color="#fce7f3"/></linearGradient></defs>
      <rect width="400" height="240" fill="url(#c)"/><rect y="180" width="400" height="60" fill="#86efac"/>
      <path d="M200 120 C 160 80, 110 110, 140 145 L200 195 L260 145 C 290 110, 240 80, 200 120Z" fill="#ec4899"/>
      ${[[60, 165, '#3b82f6'], [100, 175, '#f59e0b'], [300, 168, '#22c55e'], [340, 178, '#a855f7']]
        .map(([x, y, c]) => `<rect x="${x}" y="${y}" width="30" height="24" fill="${c}"/><rect x="${Number(x) + 12}" y="${y}" width="6" height="24" fill="#fff"/><rect x="${x}" y="${Number(y) + 9}" width="30" height="6" fill="#fff"/>`)
        .join('')}
      <circle cx="40" cy="60" r="14" fill="#fff" opacity=".8"/><circle cx="360" cy="50" r="10" fill="#fff" opacity=".8"/>`,
  };
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice">${escenas[escena]}${escena === 'causa' || escena === 'lago' ? '' : motos}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export default function RodadasEjemplo({
  invitado = false,
  onRequiereCuenta,
}: {
  invitado?: boolean; // vista sin iniciar sesión: las acciones piden crear cuenta
  onRequiereCuenta?: (accion: string) => void;
} = {}) {
  const { theme } = useTheme();
  const s = estilos(theme);
  const [seleccionada, setSeleccionada] = useState<Rodada | null>(null);
  const [uid, setUid] = useState<string | null>(null);
  const [asistencias, setAsistencias] = useState<string[]>([]); // claves de rodadas que confirmé
  const [conteos, setConteos] = useState<Record<string, number>>({}); // confirmaciones reales por rodada
  const [remoto, setRemoto] = useState(true);
  const [guardando, setGuardando] = useState(false);

  const cargarAsistencias = useCallback(async () => {
    const { data: sesion } = await supabase.auth.getSession();
    const yo = sesion.session?.user.id ?? null;
    setUid(yo);
    const { data, error } = await supabase.from('rodadas_asistencias').select('rodada_clave,perfil_id');
    let mias: string[];
    if (error) {
      if (!tablaFaltante(error)) console.warn('No se pudieron cargar las asistencias:', error.message);
      setRemoto(false);
      setConteos({});
      mias = leerLocal(yo);
    } else {
      setRemoto(true);
      const filas = (data ?? []) as { rodada_clave: string; perfil_id: string }[];
      const c: Record<string, number> = {};
      filas.forEach((f) => (c[f.rodada_clave] = (c[f.rodada_clave] ?? 0) + 1));
      setConteos(c);
      mias = filas.filter((f) => f.perfil_id === yo).map((f) => f.rodada_clave);
    }
    setAsistencias(mias);
    // Los recordatorios del navegador siguen a la cuenta que inició sesión.
    RODADAS.forEach((r) => {
      if (mias.includes(idRecordatorio(r.titulo))) programarAviso(r);
      else cancelarRecordatorio(idRecordatorio(r.titulo));
    });
  }, []);

  useEffect(() => {
    if (!invitado) void cargarAsistencias();
  }, [cargarAsistencias, invitado]);

  const confirmada = (r: Rodada) => asistencias.includes(idRecordatorio(r.titulo));
  const totalAsistentes = (r: Rodada) =>
    r.asistentes + (remoto ? conteos[idRecordatorio(r.titulo)] ?? 0 : confirmada(r) ? 1 : 0);

  const guardarAsistencia = async (r: Rodada, asistir: boolean): Promise<boolean> => {
    const clave = idRecordatorio(r.titulo);
    let local = !remoto;
    if (remoto) {
      setGuardando(true);
      const { error } = asistir
        ? await supabase.from('rodadas_asistencias').insert({ rodada_clave: clave, perfil_id: uid })
        : await supabase.from('rodadas_asistencias').delete().eq('rodada_clave', clave).eq('perfil_id', uid);
      setGuardando(false);
      // 23505 = ya estaba confirmada; no es error.
      if (error && !(asistir && error.code === '23505')) {
        if (!tablaFaltante(error)) {
          mostrarAviso('No se pudo guardar tu asistencia', error.message, 'error');
          return false;
        }
        local = true;
      }
    }
    if (local) {
      const lista = asistir ? [...asistencias.filter((c) => c !== clave), clave] : asistencias.filter((c) => c !== clave);
      localStorage.setItem(claveLocal(uid), JSON.stringify(lista));
    }
    await cargarAsistencias();
    return true;
  };

  const confirmarAsistencia = async (r: Rodada) => {
    if (invitado) {
      setSeleccionada(null);
      onRequiereCuenta?.('confirmar tu asistencia a la rodada');
      return;
    }
    if (guardando) return;
    const fecha = proximaFecha(r.dia, r.hora);
    if (!(await guardarAsistencia(r, true))) return;

    const permiso = await pedirPermisoNotificaciones();
    programarAviso(r);

    await notificar(
      '¡Asistencia confirmada!',
      `Te esperamos en "${r.titulo}" el ${formatoFecha(fecha)}. Te recordaremos un día antes.`.replace('m.. ', 'm. '),
      { tag: 'confirmacion-' + idRecordatorio(r.titulo), tipo: 'exito' },
    );
    if (!permiso) {
      mostrarAviso(
        'Activa las notificaciones',
        'Permite las notificaciones de RidersMX en tu navegador para recibir el recordatorio aunque estés en otra pestaña.',
        'aviso',
        8000,
      );
    }
  };

  const cancelarAsistencia = async (r: Rodada) => {
    if (guardando) return;
    if (!(await guardarAsistencia(r, false))) return;
    cancelarRecordatorio(idRecordatorio(r.titulo));
    mostrarAviso('Asistencia cancelada', `Ya no recibirás el recordatorio de "${r.titulo}".`, 'info');
  };

  // Para la demostración: muestra el recordatorio en 5 segundos sin esperar un día.
  const probarRecordatorio = async (r: Rodada) => {
    await pedirPermisoNotificaciones();
    const fecha = proximaFecha(r.dia, r.hora);
    mostrarAviso('Recordatorio de prueba', 'Te llegará en 5 segundos.', 'info', 4000);
    programarRecordatorio(
      idRecordatorio(r.titulo) + '-prueba',
      new Date(Date.now() + 5000),
      `Mañana es "${r.titulo}" 🏍️`,
      `Salida: ${r.lugar} · ${formatoFecha(fecha)} · Revisa tu moto y lleva tu equipo.`,
    );
  };

  return (
    <View style={s.seccion}>
      <View style={s.encabezado}>
        <View style={{ flex: 1, minWidth: 220 }}>
          <Text style={s.titulo}>Rodadas de la comunidad</Text>
          <Text style={s.subtitulo}>Ejemplos de salidas que organizan los riders. Haz clic en una para ver el detalle.</Text>
        </View>
        <Pressable
          onPress={() => (invitado ? onRequiereCuenta?.('organizar tus propias rodadas') : navigate('Calendario'))}
          style={s.boton}
        >
          <Ionicons name="add-circle-outline" size={18} color={theme.onPrimary} />
          <Text style={s.botonTexto}>Organizar rodada</Text>
        </Pressable>
      </View>

      <View style={s.grid}>
        {RODADAS.map((r) => (
          <Pressable
            key={r.titulo}
            onPress={() => setSeleccionada(r)}
            style={({ hovered }: any) => [s.tarjeta, hovered && s.tarjetaHover]}
            aria-label={`Ver detalle de ${r.titulo}`}
          >
            <View style={s.portada}>
              <Image source={{ uri: ilustracion(r.escena) }} style={StyleSheet.absoluteFill} resizeMode="cover" />
              <View style={s.etiqueta}>
                <Text style={s.etiquetaTexto}>{r.nivel}</Text>
              </View>
              <View style={[s.iconoPortada, { backgroundColor: r.color }]}>
                <Ionicons name={r.icono} size={18} color="#fff" />
              </View>
              {confirmada(r) && (
                <View style={s.asistire}>
                  <Ionicons name="checkmark-circle" size={14} color="#fff" />
                  <Text style={s.asistireTexto}>Asistirás</Text>
                </View>
              )}
            </View>
            <View style={s.cuerpo}>
              <Text style={s.tarjetaTitulo}>{r.titulo}</Text>
              <View style={s.dato}>
                <Ionicons name="location-outline" size={15} color={theme.textSecondary} />
                <Text style={s.datoTexto} numberOfLines={1}>{r.lugar}</Text>
              </View>
              <View style={s.dato}>
                <Ionicons name="time-outline" size={15} color={theme.textSecondary} />
                <Text style={s.datoTexto}>{r.cuando}</Text>
              </View>
              <View style={s.pieTarjeta}>
                <Text style={s.km}>
                  {r.km} km · {totalAsistentes(r)} asistentes
                </Text>
                <Text style={[s.verMas, { color: r.color }]}>Ver detalle →</Text>
              </View>
            </View>
          </Pressable>
        ))}
      </View>

      <Modal visible={!!seleccionada} transparent animationType="fade" onRequestClose={() => setSeleccionada(null)}>
        <Pressable style={s.fondoModal} onPress={() => setSeleccionada(null)}>
          {seleccionada && (
            <Pressable style={s.modal} onPress={() => {}}>
              <ScrollView>
                <View style={s.modalPortada}>
                  <Image source={{ uri: ilustracion(seleccionada.escena) }} style={StyleSheet.absoluteFill} resizeMode="cover" />
                  <Pressable onPress={() => setSeleccionada(null)} style={s.cerrar} aria-label="Cerrar detalle">
                    <Ionicons name="close" size={22} color="#0f172a" />
                  </Pressable>
                </View>
                <View style={s.modalCuerpo}>
                  <View style={s.filaChips}>
                    <View style={[s.chip, { backgroundColor: seleccionada.color }]}>
                      <Text style={s.chipTexto}>{seleccionada.nivel}</Text>
                    </View>
                    <View style={[s.chip, { backgroundColor: theme.mutedBg }]}>
                      <Text style={[s.chipTexto, { color: theme.textSecondary }]}>Ejemplo</Text>
                    </View>
                    {confirmada(seleccionada) && (
                      <View style={[s.chip, { backgroundColor: '#16a34a' }]}>
                        <Text style={s.chipTexto}>✓ Asistirás</Text>
                      </View>
                    )}
                  </View>
                  <Text style={s.modalTitulo}>{seleccionada.titulo}</Text>
                  <Text style={s.modalDescripcion}>{seleccionada.descripcion}</Text>

                  {/* Confirmar asistencia */}
                  {confirmada(seleccionada) ? (
                    <View style={s.cajaConfirmada}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 } as any}>
                        <Ionicons name="checkmark-circle" size={26} color="#16a34a" />
                        <View style={{ flex: 1 }}>
                          <Text style={s.confirmadaTitulo}>Asistencia confirmada</Text>
                          <Text style={s.confirmadaTexto}>
                            Te recordaremos el{' '}
                            {formatoFecha(new Date(proximaFecha(seleccionada.dia, seleccionada.hora).getTime() - 86_400_000))}
                          </Text>
                        </View>
                      </View>
                      <View style={s.filaBotones}>
                        <Pressable style={s.botonMini} onPress={() => void probarRecordatorio(seleccionada)}>
                          <Ionicons name="notifications-outline" size={16} color={theme.textPrimary} />
                          <Text style={s.botonMiniTexto}>Probar recordatorio ahora</Text>
                        </Pressable>
                        <Pressable style={s.botonMini} onPress={() => void cancelarAsistencia(seleccionada)}>
                          <Ionicons name="close-circle-outline" size={16} color={theme.dangerText} />
                          <Text style={[s.botonMiniTexto, { color: theme.dangerText }]}>Cancelar asistencia</Text>
                        </Pressable>
                      </View>
                    </View>
                  ) : (
                    <Pressable
                      style={[s.botonConfirmar, { backgroundColor: seleccionada.color }]}
                      onPress={() => void confirmarAsistencia(seleccionada)}
                    >
                      <Ionicons name="hand-right-outline" size={20} color="#fff" />
                      <Text style={s.botonConfirmarTexto}>Confirmar asistencia</Text>
                    </Pressable>
                  )}

                  <View style={s.datosGrid}>
                    {[
                      ['location-outline', 'Punto de salida', seleccionada.lugar],
                      ['calendar-outline', 'Próxima fecha', formatoFecha(proximaFecha(seleccionada.dia, seleccionada.hora))],
                      ['speedometer-outline', 'Distancia', `${seleccionada.km} km aprox.`],
                      ['hourglass-outline', 'Duración', seleccionada.duracion],
                      ['people-outline', 'Organiza', seleccionada.organiza],
                      ['person-add-outline', 'Asistentes', `${totalAsistentes(seleccionada)} riders confirmados`],
                    ].map(([icono, etiqueta, valor]) => (
                      <View key={etiqueta} style={s.datoCaja}>
                        <Ionicons name={icono as IconName} size={18} color={seleccionada.color} />
                        <View style={{ flex: 1 }}>
                          <Text style={s.datoEtiqueta}>{etiqueta}</Text>
                          <Text style={s.datoValor}>{valor}</Text>
                        </View>
                      </View>
                    ))}
                  </View>

                  <Text style={s.subTitulo}>Itinerario</Text>
                  {seleccionada.itinerario.map((p) => (
                    <View key={p} style={s.lista}>
                      <View style={[s.punto, { backgroundColor: seleccionada.color }]} />
                      <Text style={s.listaTexto}>{p}</Text>
                    </View>
                  ))}

                  <Text style={s.subTitulo}>Recomendaciones</Text>
                  {seleccionada.recomendaciones.map((p) => (
                    <View key={p} style={s.lista}>
                      <Ionicons name="checkmark-circle" size={16} color={theme.successText} />
                      <Text style={s.listaTexto}>{p}</Text>
                    </View>
                  ))}

                  <View style={s.acciones}>
                    <Pressable onPress={() => setSeleccionada(null)} style={s.botonSec}>
                      <Text style={s.botonSecTexto}>Cerrar</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        setSeleccionada(null);
                        if (invitado) onRequiereCuenta?.('organizar tus propias rodadas');
                        else navigate('EventoForm');
                      }}
                      style={[s.boton, { backgroundColor: seleccionada.color }]}
                    >
                      <Ionicons name="calendar" size={18} color="#fff" />
                      <Text style={s.botonTexto}>Crear una rodada así</Text>
                    </Pressable>
                  </View>
                </View>
              </ScrollView>
            </Pressable>
          )}
        </Pressable>
      </Modal>
    </View>
  );
}

const estilos = (theme: ReturnType<typeof useTheme>['theme']) =>
  StyleSheet.create({
    seccion: { marginTop: 24 },
    encabezado: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 14 } as any,
    titulo: { fontSize: 20, fontWeight: '800', color: theme.textPrimary },
    subtitulo: { fontSize: 14, color: theme.textSecondary, marginTop: 2 },
    boton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: theme.primary,
      paddingHorizontal: 16,
      paddingVertical: 11,
      borderRadius: 10,
    } as any,
    botonTexto: { color: '#fff', fontWeight: '700', fontSize: 14 },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 } as any,
    tarjeta: {
      flexGrow: 1,
      flexBasis: 260,
      backgroundColor: theme.card,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: theme.border,
      overflow: 'hidden',
      cursor: 'pointer',
      transitionDuration: '150ms',
    } as any,
    tarjetaHover: { transform: [{ translateY: -3 }], boxShadow: '0 12px 28px rgba(15,23,42,0.14)' } as any,
    portada: { height: 140, backgroundColor: theme.mutedBg },
    etiqueta: {
      position: 'absolute',
      top: 10,
      right: 10,
      backgroundColor: 'rgba(255,255,255,0.94)',
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
    },
    etiquetaTexto: { fontSize: 12, fontWeight: '700', color: '#0f172a' },
    iconoPortada: {
      position: 'absolute',
      left: 12,
      bottom: -16,
      width: 36,
      height: 36,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 3,
      borderColor: theme.card,
    },
    cuerpo: { padding: 16, paddingTop: 22, gap: 6 } as any,
    tarjetaTitulo: { fontSize: 16, fontWeight: '700', color: theme.textPrimary, marginBottom: 2 },
    dato: { flexDirection: 'row', alignItems: 'center', gap: 6 } as any,
    datoTexto: { fontSize: 13, color: theme.textPrimary, flex: 1 },
    pieTarjeta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 },
    km: { fontSize: 13, fontWeight: '700', color: theme.textSecondary },
    verMas: { fontSize: 13, fontWeight: '700' },
    fondoModal: { flex: 1, backgroundColor: 'rgba(15,23,42,0.6)', alignItems: 'center', justifyContent: 'center', padding: 20 },
    modal: {
      width: '100%',
      maxWidth: 640,
      maxHeight: '92%',
      backgroundColor: theme.card,
      borderRadius: 20,
      overflow: 'hidden',
      cursor: 'auto',
    } as any,
    modalPortada: { height: 220, backgroundColor: theme.mutedBg },
    cerrar: {
      position: 'absolute',
      top: 12,
      right: 12,
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: 'rgba(255,255,255,0.95)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    modalCuerpo: { padding: 24 },
    filaChips: { flexDirection: 'row', gap: 8, marginBottom: 10 } as any,
    chip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
    chipTexto: { fontSize: 12, fontWeight: '700', color: '#fff' },
    modalTitulo: { fontSize: 24, fontWeight: '800', color: theme.textPrimary, marginBottom: 8 },
    modalDescripcion: { fontSize: 15, lineHeight: 22, color: theme.textSecondary, marginBottom: 18 },
    datosGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 8 } as any,
    datoCaja: {
      flexGrow: 1,
      flexBasis: 240,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      padding: 12,
      borderRadius: 12,
      backgroundColor: theme.background,
      borderWidth: 1,
      borderColor: theme.border,
    } as any,
    datoEtiqueta: { fontSize: 12, color: theme.textSecondary },
    datoValor: { fontSize: 14, fontWeight: '600', color: theme.textPrimary },
    subTitulo: { fontSize: 16, fontWeight: '800', color: theme.textPrimary, marginTop: 16, marginBottom: 8 },
    lista: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 } as any,
    punto: { width: 8, height: 8, borderRadius: 4 },
    listaTexto: { fontSize: 14, color: theme.textPrimary, flex: 1 },
    acciones: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 22, flexWrap: 'wrap' } as any,
    asistire: {
      position: 'absolute',
      top: 10,
      left: 10,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: '#16a34a',
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
    } as any,
    asistireTexto: { color: '#fff', fontSize: 12, fontWeight: '700' },
    botonConfirmar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      paddingVertical: 14,
      borderRadius: 12,
      marginBottom: 18,
    } as any,
    botonConfirmarTexto: { color: '#fff', fontSize: 16, fontWeight: '800' },
    cajaConfirmada: {
      backgroundColor: '#f0fdf4',
      borderWidth: 1,
      borderColor: '#bbf7d0',
      borderRadius: 12,
      padding: 14,
      marginBottom: 18,
      gap: 12,
    } as any,
    confirmadaTitulo: { fontSize: 16, fontWeight: '800', color: '#166534' },
    confirmadaTexto: { fontSize: 14, color: '#166534' },
    filaBotones: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } as any,
    botonMini: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 8,
      backgroundColor: '#fff',
      borderWidth: 1,
      borderColor: '#d1d5db',
    } as any,
    botonMiniTexto: { fontSize: 13, fontWeight: '700', color: '#0f172a' },
    botonSec: { paddingHorizontal: 18, paddingVertical: 11, borderRadius: 10, borderWidth: 1, borderColor: theme.border },
    botonSecTexto: { fontSize: 14, fontWeight: '700', color: theme.textPrimary },
  });
