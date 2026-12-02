// WebShell.tsx - Solo para la versión web (PWA).
// Envuelve la app con una barra de navegación superior tipo página web
// (Inicio + menús desplegables) en lugar de la barra de pestañas inferior.
import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, Image, StyleSheet, ScrollView, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CommonActions } from '@react-navigation/native';
import { navigationRef } from '../utils/helper/navigationRef';
import { MultiAccountService } from '../services/MultiAccountService';
import { useTheme } from '../../assets/theme/ThemeContext';
import { confirmarDialogo, mostrarAviso } from '../utils/webAlert';
import { rearmarRecordatorios } from '../utils/webNotificar';
import { useNotificacionesWeb, type NotificacionApp } from '../utils/hooks/useNotificacionesWeb';

function haceCorto(fecha: string): string {
  const min = Math.floor((Date.now() - new Date(fecha).getTime()) / 60000);
  if (min < 1) return 'ahora';
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `hace ${h} h`;
  return `hace ${Math.floor(h / 24)} d`;
}

type IconName = React.ComponentProps<typeof Ionicons>['name'];
type Enlace = { ruta: string; label: string; icono: IconName; tab?: boolean };
type Grupo = { id: string; label: string; icono: IconName; enlaces: Enlace[] };

// Pantallas que se muestran sin la barra (antes de iniciar sesión).
const SIN_BARRA = ['Onboarding', 'Login', 'Register'];

const INICIO: Enlace = { ruta: 'Inicio', label: 'Inicio', icono: 'home-outline', tab: true };

const GRUPOS: Grupo[] = [
  {
    id: 'cuenta',
    label: 'Mi cuenta',
    icono: 'person-circle-outline',
    enlaces: [
      { ruta: 'Perfil', label: 'Mi perfil', icono: 'person-outline', tab: true },
      { ruta: 'MisMotos', label: 'Mi garaje', icono: 'bicycle-outline' },
      { ruta: 'Calendario', label: 'Mi agenda', icono: 'calendar-outline' },
      { ruta: 'Estadisticas', label: 'Estadísticas', icono: 'stats-chart-outline' },
      { ruta: 'Insignias', label: 'Insignias', icono: 'ribbon-outline' },
    ],
  },
  {
    id: 'comunidad',
    label: 'Comunidad',
    icono: 'people-outline',
    enlaces: [
      { ruta: 'Foro', label: 'Foro de riders', icono: 'chatbubbles-outline' },
      { ruta: 'ForoCrearPublicacion', label: 'Nueva publicación', icono: 'create-outline' },
      { ruta: 'Resenas', label: 'Reseñas', icono: 'star-outline' },
    ],
  },
  {
    id: 'taller',
    label: 'Taller',
    icono: 'construct-outline',
    enlaces: [
      { ruta: 'Mantenimiento', label: 'Mantenimiento y simulador', icono: 'build-outline' },
      { ruta: 'SimuladorLibreria', label: 'Librería del simulador', icono: 'albums-outline' },
      { ruta: 'Diagnostico', label: 'Diagnóstico con IA', icono: 'pulse-outline' },
    ],
  },
  {
    id: 'seguridad',
    label: 'Seguridad vial',
    icono: 'shield-checkmark-outline',
    enlaces: [
      { ruta: 'PreRideChecklist', label: 'Checklist pre-rodada', icono: 'checkbox-outline' },
      { ruta: 'EmergencyServices', label: 'Auxilio en carretera', icono: 'call-outline' },
      { ruta: 'FuelRangeCalculator', label: 'Calculadora de autonomía', icono: 'speedometer-outline' },
      { ruta: 'DiarioRutas', label: 'Diario de rutas', icono: 'map-outline' },
    ],
  },
  {
    id: 'ajustes',
    label: 'Ajustes',
    icono: 'settings-outline',
    enlaces: [
      { ruta: 'Configuracion', label: 'Configuración', icono: 'settings-outline' },
      { ruta: 'Notificaciones', label: 'Notificaciones', icono: 'notifications-outline' },
      { ruta: 'TiempoUso', label: 'Tiempo de uso', icono: 'time-outline' },
      { ruta: 'Ayuda', label: 'Ayuda y soporte', icono: 'help-circle-outline' },
    ],
  },
];

function ir(enlace: Enlace) {
  if (!navigationRef.isReady()) return;
  if (enlace.tab) {
    navigationRef.navigate('MainApp', { screen: enlace.ruta });
  } else {
    navigationRef.navigate(enlace.ruta);
  }
}


// En web se cierran todas las cuentas guardadas en el navegador y se vuelve al login.
// (Antes, si había otra cuenta guardada, se cambiaba a ella y parecía que no se cerraba.)
async function cerrarSesion() {
  const eleccion = await confirmarDialogo('Cerrar sesión', '¿Seguro que deseas salir de tu cuenta?', [
    { texto: 'Cancelar', estilo: 'cancel' },
    { texto: 'Sí, salir', estilo: 'destructive' },
  ]);
  if (eleccion !== 1) return;
  try {
    await MultiAccountService.signOutAllAccounts();
  } catch (error) {
    console.error('Error al cerrar sesión, limpiando datos locales:', error);
  }
  // Limpieza de respaldo: tokens de Supabase y cuentas guardadas.
  try {
    Object.keys(window.localStorage)
      .filter((k) => k.startsWith('sb-') || k.startsWith('@multi_account') || k === '@active_account_id')
      .forEach((k) => window.localStorage.removeItem(k));
  } catch {}
  if (navigationRef.isReady()) {
    navigationRef.dispatch(CommonActions.reset({ index: 0, routes: [{ name: 'Login' }] }));
  }
  mostrarAviso('Sesión cerrada', 'Vuelve pronto, rider.', 'exito');
}

export default function WebShell({ ruta, children }: { ruta: string; children: React.ReactNode }) {
  const { theme } = useTheme();
  const { width } = useWindowDimensions();
  const [abierto, setAbierto] = useState<string | null>(null);
  const [menuMovil, setMenuMovil] = useState(false);
  const estrecho = width < 900;
  const s = estilos(theme);

  // IMPORTANTE: la navegación (children) siempre se dibuja en la misma posición del árbol.
  // Si cambiara de lugar al pasar de login a la app, React la reiniciaría y la sesión
  // "regresaría" a la pantalla inicial (por eso antes no se cerraba la sesión).
  const modo: 'plano' | 'auth' | 'app' | 'invitado' =
    ruta === 'Onboarding'
      ? 'plano'
      : ruta === 'Invitado'
        ? 'invitado'
        : SIN_BARRA.includes(ruta)
          ? 'auth'
          : 'app';
  const irA = (nombre: string) => {
    setMenuMovil(false);
    if (navigationRef.isReady()) navigationRef.navigate(nombre);
  };

  // Barra para visitantes sin sesión.
  const barraInvitado = (
    <View style={s.barra}>
      <View style={s.barraInterior}>
        <Pressable style={s.marca} onPress={() => irA('Invitado')}>
          <Image source={require('../../assets/logo-ridersmx.webp')} style={s.logo} />
          <Text style={s.marcaTexto}>RidersMX</Text>
        </Pressable>
        <View style={s.enlaces}>
          {!estrecho && (
            <View style={[s.enlace, s.enlaceActivo]}>
              <Ionicons name="compass-outline" size={18} color={theme.primary} />
              <Text style={[s.enlaceTexto, { color: theme.primary }]}>Explorar</Text>
            </View>
          )}
          <Pressable
            onPress={() => irA('Login')}
            style={({ hovered }: any) => [s.enlace, hovered && s.enlaceActivo, { marginLeft: 8 }]}
          >
            <Text style={s.enlaceTexto}>Iniciar sesión</Text>
          </Pressable>
          <Pressable onPress={() => irA('Register')} style={s.registrarse}>
            <Text style={s.registrarseTexto}>{estrecho ? 'Registrarse' : 'Crear cuenta'}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );

  // Recordatorios de rodadas guardados en el navegador.
  useEffect(() => {
    rearmarRecordatorios();
  }, []);

  // Notificaciones de la app (por ejemplo, nuevas ofertas en tus ventas).
  const notif = useNotificacionesWeb(modo === 'app');
  const abrirNotificacion = (n: NotificacionApp) => {
    setAbierto(null);
    setMenuMovil(false);
    void notif.marcarLeida(n.id);
    if (n.publicacion_id && navigationRef.isReady()) {
      navigationRef.navigate('Foro', { publicacionId: n.publicacion_id });
    }
  };

  const panelNotificaciones = (
    <View style={estrecho ? undefined : s.desplegableNotif}>
      <View style={s.notifCabecera}>
        <Text style={s.notifTitulo}>Notificaciones</Text>
        {notif.noLeidas > 0 && (
          <Pressable onPress={() => void notif.marcarTodas()}>
            <Text style={s.migaLink}>Marcar todas como leídas</Text>
          </Pressable>
        )}
      </View>
      {notif.lista.length === 0 ? (
        <Text style={s.notifVacia}>No tienes notificaciones por ahora.</Text>
      ) : (
        notif.lista.slice(0, 8).map((n) => (
          <Pressable
            key={n.id}
            onPress={() => abrirNotificacion(n)}
            style={({ hovered }: any) => [s.notifItem, !n.leida && s.notifNoLeida, hovered && { backgroundColor: theme.mutedBg }]}
          >
            <View style={[s.notifIcono, { backgroundColor: n.tipo === 'puja' ? '#2563eb' : theme.primary }]}>
              <Ionicons name={n.tipo === 'puja' ? 'pricetags' : 'notifications'} size={16} color="#fff" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[s.itemTexto, { fontWeight: n.leida ? '500' : '700' }]} numberOfLines={2}>
                {n.titulo}
              </Text>
              {!!n.mensaje && (
                <Text style={s.notifMensaje} numberOfLines={2}>
                  {n.mensaje}
                </Text>
              )}
              <Text style={s.notifFecha}>{haceCorto(n.created_at)}</Text>
            </View>
            {!n.leida && <View style={s.puntoAzul} />}
          </Pressable>
        ))
      )}
    </View>
  );

  const enlaceActual = [INICIO, ...GRUPOS.flatMap((g) => g.enlaces)].find((e) => e.ruta === ruta);
  const grupoActual = GRUPOS.find((g) => g.enlaces.some((e) => e.ruta === ruta));
  const enInicio = ruta === 'Inicio' || ruta === 'Menu' || ruta === 'MainApp';
  const grupoActivo = grupoActual?.id;

  const navegar = (enlace: Enlace) => {
    setAbierto(null);
    setMenuMovil(false);
    ir(enlace);
  };

  const itemMenu = (e: Enlace) => {
    const actual = e.ruta === ruta || (e.ruta === 'Inicio' && enInicio);
    return (
      <Pressable
        key={e.ruta}
        onPress={() => navegar(e)}
        style={({ hovered }: any) => [s.item, (hovered || actual) && { backgroundColor: theme.mutedBg }]}
      >
        <Ionicons name={e.icono} size={18} color={actual ? theme.primary : theme.textSecondary} />
        <Text style={[s.itemTexto, actual && { color: theme.primary, fontWeight: '700' }]}>{e.label}</Text>
      </Pressable>
    );
  };

  // Panel de marca (login / registro)
  const panelMarca =
    modo !== 'auth' ? null : (
      <View style={[s.authMarca, estrecho && s.authMarcaEstrecha]}>
        <View style={s.marca}>
          <Image source={require('../../assets/logo-ridersmx.webp')} style={s.logo} />
          <Text style={[s.marcaTexto, { color: '#fff' }]}>RidersMX</Text>
        </View>
        {!estrecho && (
          <View style={{ marginTop: 'auto', marginBottom: 'auto' } as any}>
            <Text style={s.authTitulo}>La comunidad de motociclistas de México.</Text>
            <Text style={s.authTexto}>
              Administra tu garaje, organiza rodadas, comparte reseñas y diagnostica tu moto con IA desde cualquier navegador.
            </Text>
            {[
              ['bicycle-outline', 'Garaje digital con tus motos y mantenimientos'],
              ['calendar-outline', 'Agenda de rodadas con recordatorios'],
              ['chatbubbles-outline', 'Foro y reseñas de la comunidad'],
              ['pulse-outline', 'Diagnóstico de fallas con inteligencia artificial'],
            ].map(([icono, texto]) => (
              <View key={texto} style={s.authPunto}>
                <View style={s.authIcono}>
                  <Ionicons name={icono as IconName} size={18} color="#fff" />
                </View>
                <Text style={s.authPuntoTexto}>{texto}</Text>
              </View>
            ))}
          </View>
        )}
        <Pressable onPress={() => irA('Invitado')} style={[s.explorar, estrecho && { marginTop: 10 }]}>
          <Ionicons name="compass-outline" size={18} color="#fff" />
          <Text style={s.explorarTexto}>Explorar sin cuenta</Text>
          <Ionicons name="arrow-forward" size={16} color="#fff" />
        </Pressable>
        {!estrecho && <Text style={s.authPie}>© {new Date().getFullYear()} RidersMX · Proyecto académico</Text>}
      </View>
    );

  // Barra superior (app)
  const barra =
    modo === 'invitado' ? barraInvitado : modo !== 'app' ? null : (
      <View style={s.barra}>
        <View style={s.barraInterior}>
          <Pressable style={s.marca} onPress={() => navegar(INICIO)}>
            <Image source={require('../../assets/logo-ridersmx.webp')} style={s.logo} />
            <Text style={s.marcaTexto}>RidersMX</Text>
          </Pressable>

          {estrecho ? (
            <Pressable onPress={() => setMenuMovil((v) => !v)} style={s.hamburguesa} aria-label="Abrir menú">
              <Ionicons name={menuMovil ? 'close' : 'menu'} size={26} color={theme.textPrimary} />
              {notif.noLeidas > 0 && !menuMovil && (
                <View style={s.contador}>
                  <Text style={s.contadorTexto}>{notif.noLeidas > 9 ? '9+' : notif.noLeidas}</Text>
                </View>
              )}
            </Pressable>
          ) : (
            <View style={s.enlaces}>
              <Pressable
                onPress={() => navegar(INICIO)}
                style={({ hovered }: any) => [s.enlace, (hovered || enInicio) && s.enlaceActivo]}
              >
                <Ionicons name="home-outline" size={18} color={enInicio ? theme.primary : theme.textSecondary} />
                <Text style={[s.enlaceTexto, enInicio && { color: theme.primary }]}>Inicio</Text>
              </Pressable>

              {GRUPOS.map((g) => {
                const activo = grupoActivo === g.id;
                return (
                  // Contenedor con hover: abre el desplegable al pasar el mouse.
                  <View
                    key={g.id}
                    style={s.grupo}
                    {...({
                      onMouseEnter: () => setAbierto(g.id),
                      onMouseLeave: () => setAbierto((a) => (a === g.id ? null : a)),
                    } as any)}
                  >
                    <Pressable
                      onPress={() => setAbierto((a) => (a === g.id ? null : g.id))}
                      style={[s.enlace, (activo || abierto === g.id) && s.enlaceActivo]}
                    >
                      <Ionicons name={g.icono} size={18} color={activo ? theme.primary : theme.textSecondary} />
                      <Text style={[s.enlaceTexto, activo && { color: theme.primary }]}>{g.label}</Text>
                      <Ionicons name="chevron-down" size={14} color={theme.textSecondary} />
                    </Pressable>
                    {abierto === g.id && <View style={s.desplegable}>{g.enlaces.map(itemMenu)}</View>}
                  </View>
                );
              })}

              {/* Campana de notificaciones */}
              <View style={s.grupo}>
                <Pressable
                  onPress={() => setAbierto((a) => (a === 'notif' ? null : 'notif'))}
                  style={[s.campana, abierto === 'notif' && s.enlaceActivo]}
                  aria-label={`Notificaciones${notif.noLeidas ? `: ${notif.noLeidas} sin leer` : ''}`}
                >
                  <Ionicons name="notifications-outline" size={21} color={theme.textPrimary} />
                  {notif.noLeidas > 0 && (
                    <View style={s.contador}>
                      <Text style={s.contadorTexto}>{notif.noLeidas > 9 ? '9+' : notif.noLeidas}</Text>
                    </View>
                  )}
                </Pressable>
                {abierto === 'notif' && panelNotificaciones}
              </View>

              <Pressable
                onPress={cerrarSesion}
                style={({ hovered }: any) => [s.salir, hovered && { backgroundColor: theme.dangerBg }]}
              >
                <Ionicons name="log-out-outline" size={18} color={theme.dangerText} />
                <Text style={s.salirTexto}>Salir</Text>
              </Pressable>
            </View>
          )}
        </View>

        {estrecho && menuMovil && (
          <ScrollView style={s.panelMovil}>
            {panelNotificaciones}
            {itemMenu(INICIO)}
            {GRUPOS.map((g) => (
              <View key={g.id}>
                <Text style={s.panelTitulo}>{g.label}</Text>
                {g.enlaces.map(itemMenu)}
              </View>
            ))}
            <Pressable onPress={cerrarSesion} style={[s.item, { marginTop: 8 }]}>
              <Ionicons name="log-out-outline" size={18} color={theme.dangerText} />
              <Text style={[s.itemTexto, { color: theme.dangerText }]}>Cerrar sesión</Text>
            </Pressable>
          </ScrollView>
        )}
      </View>
    );

  // Migas de pan: Inicio / Grupo / Sección
  const migas =
    modo !== 'app' ? null : (
      <View style={s.migas}>
        <View style={s.migasInterior}>
          <Pressable onPress={() => navegar(INICIO)}>
            <Text style={s.migaLink}>Inicio</Text>
          </Pressable>
          {grupoActual && (
            <>
              <Ionicons name="chevron-forward" size={14} color={theme.textSecondary} />
              <Text style={s.migaTexto}>{grupoActual.label}</Text>
            </>
          )}
          {enlaceActual && enlaceActual.ruta !== 'Inicio' && (
            <>
              <Ionicons name="chevron-forward" size={14} color={theme.textSecondary} />
              <Text style={[s.migaTexto, { color: theme.textPrimary, fontWeight: '700' }]}>{enlaceActual.label}</Text>
            </>
          )}
        </View>
      </View>
    );

  // Pie de página (app, pantallas anchas)
  const pie =
    (modo !== 'app' && modo !== 'invitado') || estrecho ? null : (
      <View style={s.pie}>
        <View style={s.pieInterior}>
          <Text style={s.pieTexto}>© {new Date().getFullYear()} RidersMX · Comunidad de motociclistas de México</Text>
          <View style={s.pieLinks}>
            {(modo === 'invitado'
              ? [
                  { ruta: 'Login', label: 'Iniciar sesión' },
                  { ruta: 'Register', label: 'Crear cuenta' },
                ]
              : [
                  { ruta: 'Foro', label: 'Foro' },
                  { ruta: 'Resenas', label: 'Reseñas' },
                  { ruta: 'Diagnostico', label: 'Diagnóstico' },
                  { ruta: 'Ayuda', label: 'Ayuda' },
                ]
            ).map((l) => (
              <Pressable
                key={l.ruta}
                onPress={() => (modo === 'invitado' ? irA(l.ruta) : navegar({ ...l, icono: 'link-outline' }))}
              >
                <Text style={s.pieLink}>{l.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>
    );

  const estiloExterior =
    modo === 'auth'
      ? s.authFormulario
      : modo === 'app' || modo === 'invitado'
        ? [s.contenido, !estrecho && { paddingHorizontal: 24, paddingBottom: 20 }]
        : { flex: 1 };
  const estiloInterior =
    modo === 'auth'
      ? [s.authTarjeta, estrecho && s.authTarjetaEstrecha]
      : modo === 'app' || modo === 'invitado'
        ? [s.contenidoInterior, !estrecho && s.contenidoTarjeta]
        : { flex: 1 };

  return (
    <View style={[s.raiz, modo === 'auth' && !estrecho && { flexDirection: 'row' }]}>
      {panelMarca}
      {barra}
      {migas}
      <View style={estiloExterior as any}>
        <View style={estiloInterior as any}>{children}</View>
      </View>
      {pie}
    </View>
  );
}

const estilos = (theme: ReturnType<typeof useTheme>['theme']) =>
  StyleSheet.create({
    raiz: { flex: 1, backgroundColor: theme.background },
    barra: {
      backgroundColor: theme.card,
      borderBottomWidth: 1,
      borderBottomColor: theme.border,
      zIndex: 100,
      boxShadow: '0 1px 8px rgba(15,23,42,0.06)',
    } as any,
    barraInterior: {
      height: 64,
      width: '100%',
      maxWidth: 1200,
      alignSelf: 'center',
      paddingHorizontal: 24,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    marca: { flexDirection: 'row', alignItems: 'center', gap: 10 } as any,
    logo: { width: 38, height: 38, borderRadius: 10 },
    marcaTexto: { fontSize: 20, fontWeight: '800', color: theme.textPrimary },
    enlaces: { flexDirection: 'row', alignItems: 'center', gap: 4 } as any,
    enlace: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 9,
      borderRadius: 10,
    } as any,
    enlaceActivo: { backgroundColor: theme.mutedBg },
    enlaceTexto: { fontSize: 15, fontWeight: '600', color: theme.textPrimary },
    grupo: { position: 'relative', paddingVertical: 8 },
    desplegable: {
      position: 'absolute',
      top: '100%',
      left: 0,
      minWidth: 240,
      backgroundColor: theme.card,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 12,
      padding: 6,
      boxShadow: '0 12px 32px rgba(15,23,42,0.16)',
    } as any,
    item: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderRadius: 8,
    } as any,
    itemTexto: { fontSize: 15, color: theme.textPrimary },
    salir: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginLeft: 8,
      paddingHorizontal: 14,
      paddingVertical: 9,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: theme.dangerBorder,
    } as any,
    salirTexto: { fontSize: 15, fontWeight: '600', color: theme.dangerText },
    hamburguesa: { padding: 6 },
    campana: { padding: 9, borderRadius: 10, marginLeft: 4 },
    contador: {
      position: 'absolute',
      top: 2,
      right: 0,
      minWidth: 18,
      height: 18,
      borderRadius: 9,
      paddingHorizontal: 4,
      backgroundColor: '#dc2626',
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 2,
      borderColor: theme.card,
    },
    contadorTexto: { color: '#fff', fontSize: 10, fontWeight: '800' },
    desplegableNotif: {
      position: 'absolute',
      top: '100%',
      right: 0,
      width: 360,
      backgroundColor: theme.card,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 12,
      padding: 8,
      boxShadow: '0 12px 32px rgba(15,23,42,0.16)',
    } as any,
    notifCabecera: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 8,
      paddingVertical: 6,
    },
    notifTitulo: { fontSize: 15, fontWeight: '800', color: theme.textPrimary },
    notifVacia: { fontSize: 14, color: theme.textSecondary, padding: 12 },
    notifItem: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 10, borderRadius: 8 } as any,
    notifNoLeida: { backgroundColor: theme.infoBg },
    notifIcono: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
    notifMensaje: { fontSize: 13, color: theme.textSecondary, marginTop: 2 },
    notifFecha: { fontSize: 11, color: theme.textSecondary, marginTop: 3 },
    puntoAzul: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#2563eb', marginTop: 6 },
    panelMovil: { maxHeight: 520, paddingHorizontal: 16, paddingBottom: 12, borderTopWidth: 1, borderTopColor: theme.border },
    panelTitulo: {
      marginTop: 12,
      marginBottom: 4,
      marginLeft: 12,
      fontSize: 12,
      fontWeight: '700',
      letterSpacing: 1,
      textTransform: 'uppercase',
      color: theme.textSecondary,
    },
    contenido: { flex: 1, zIndex: 1 },
    contenidoInterior: { flex: 1, width: '100%', maxWidth: 1200, alignSelf: 'center' },
    contenidoTarjeta: {
      borderRadius: 16,
      borderWidth: 1,
      borderColor: theme.border,
      overflow: 'hidden',
      backgroundColor: theme.background,
      boxShadow: '0 4px 20px rgba(15,23,42,0.06)',
    } as any,
    migas: { zIndex: 1 },
    migasInterior: {
      width: '100%',
      maxWidth: 1200,
      alignSelf: 'center',
      paddingHorizontal: 24,
      paddingVertical: 12,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    } as any,
    migaLink: { fontSize: 14, color: theme.primary, fontWeight: '600' },
    migaTexto: { fontSize: 14, color: theme.textSecondary },
    pie: { backgroundColor: '#0f172a' },
    pieInterior: {
      width: '100%',
      maxWidth: 1200,
      alignSelf: 'center',
      paddingHorizontal: 24,
      paddingVertical: 14,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    pieTexto: { color: '#94a3b8', fontSize: 13 },
    pieLinks: { flexDirection: 'row', gap: 20 } as any,
    pieLink: { color: '#cbd5e1', fontSize: 13, fontWeight: '600' },
    authRaiz: { flex: 1, flexDirection: 'row', backgroundColor: theme.background },
    authMarca: {
      flex: 1,
      maxWidth: 560,
      padding: 48,
      backgroundImage: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 60%, #3b82f6 100%)',
      backgroundColor: '#1e3a8a',
    } as any,
    authMarcaEstrecha: { flex: 0, maxWidth: undefined, paddingVertical: 18, paddingHorizontal: 20 },
    authTitulo: { color: '#fff', fontSize: 38, fontWeight: '800', lineHeight: 46, marginBottom: 14 },
    authTexto: { color: '#cbd5e1', fontSize: 17, lineHeight: 26, marginBottom: 28 },
    authPunto: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 } as any,
    authIcono: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: 'rgba(255,255,255,0.14)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    authPuntoTexto: { color: '#e2e8f0', fontSize: 15 },
    authPie: { color: '#94a3b8', fontSize: 13, marginTop: 16 },
    explorar: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: 8,
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.45)',
      backgroundColor: 'rgba(255,255,255,0.10)',
    } as any,
    explorarTexto: { color: '#fff', fontWeight: '700', fontSize: 14 },
    registrarse: { backgroundColor: theme.primary, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10, marginLeft: 4 },
    registrarseTexto: { color: '#fff', fontWeight: '800', fontSize: 15 },
    authFormulario: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
    authTarjeta: {
      width: '100%',
      maxWidth: 460,
      height: 640,
      maxHeight: '100%',
      backgroundColor: theme.background,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: theme.border,
      paddingHorizontal: 12,
      overflow: 'hidden',
      boxShadow: '0 20px 50px rgba(15,23,42,0.12)',
    } as any,
    authTarjetaEstrecha: { height: undefined, flex: 1, borderRadius: 16 },
  });
