// InvitadoScreen.tsx - PWA: vista de RidersMX sin iniciar sesión.
// Muestra rodadas, publicaciones del foro y una vista previa del chat con IA.
// Las acciones (asistir, ofertar, preguntar a la IA) piden crear cuenta.
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Modal, TextInput } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../assets/theme/ThemeContext';
import { supabase } from '../../services/supabase';
import RodadasEjemplo from '../../components/RodadasEjemplo';

type IconName = React.ComponentProps<typeof Ionicons>['name'];
type Post = { id: string; titulo: string; contenido: string; categoria: string; created_at?: string };

const COLOR_CATEGORIA: Record<string, string> = {
  Rutas: '#059669',
  'Mecánica': '#d97706',
  'Compra/Venta': '#2563eb',
  'Off-Topic': '#7c3aed',
};

const PREGUNTAS_IA = [
  '¿Por qué mi moto truena al acelerar?',
  '¿Cada cuánto cambio el aceite?',
  'Mi moto no enciende en frío',
];

export default function InvitadoScreen({ navigation }: any) {
  const { theme } = useTheme();
  const s = estilos(theme);
  const [motivo, setMotivo] = useState<string | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [textoIA, setTextoIA] = useState('');

  useEffect(() => {
    void supabase
      .from('foro_publicaciones')
      .select('id,titulo,contenido,categoria,created_at')
      .order('created_at', { ascending: false })
      .limit(4)
      .then(({ data, error }) => {
        if (error) console.warn('No se pudo cargar la vista previa del foro:', error.message);
        setPosts((data ?? []) as Post[]);
      });
  }, []);

  const pedirCuenta = (accion: string) => setMotivo(accion);

  return (
    <ScrollView style={s.contenedor} contentContainerStyle={s.contenido}>
      {/* Bienvenida */}
      <View style={s.hero}>
        <Text style={s.heroEtiqueta}>Estás viendo RidersMX como invitado</Text>
        <Text style={s.heroTitulo}>Descubre lo que pasa en la comunidad</Text>
        <Text style={s.heroTexto}>
          Mira las próximas rodadas, lo que se comparte en el foro y prueba cómo funciona el diagnóstico con IA. Crea tu cuenta gratis para participar.
        </Text>
        <View style={s.heroAcciones}>
          <Pressable style={s.botonPri} onPress={() => navigation.navigate('Register')}>
            <Ionicons name="person-add-outline" size={18} color="#fff" />
            <Text style={s.botonPriTexto}>Crear cuenta gratis</Text>
          </Pressable>
          <Pressable style={s.botonSecClaro} onPress={() => navigation.navigate('Login')}>
            <Text style={s.botonSecClaroTexto}>Ya tengo cuenta</Text>
          </Pressable>
        </View>
      </View>

      {/* Rodadas */}
      <RodadasEjemplo invitado onRequiereCuenta={pedirCuenta} />

      {/* Foro */}
      <View style={s.seccion}>
        <View style={s.seccionCabecera}>
          <View style={{ flex: 1, minWidth: 220 }}>
            <Text style={s.seccionTitulo}>Lo último en el foro</Text>
            <Text style={s.seccionSub}>Publicaciones recientes de la comunidad.</Text>
          </View>
          <Pressable style={s.botonSec} onPress={() => pedirCuenta('ver el foro completo y publicar')}>
            <Text style={s.botonSecTexto}>Ver todo el foro</Text>
          </Pressable>
        </View>
        <View style={s.gridPosts}>
          {posts.length === 0 ? (
            <Text style={s.seccionSub}>Aún no hay publicaciones para mostrar.</Text>
          ) : (
            posts.map((p) => {
              const color = COLOR_CATEGORIA[p.categoria] ?? theme.primary;
              return (
                <Pressable
                  key={p.id}
                  onPress={() =>
                    pedirCuenta(p.categoria === 'Compra/Venta' ? 'ver la publicación completa y hacer una oferta' : 'ver la publicación completa y participar')
                  }
                  style={({ hovered }: any) => [s.post, hovered && { borderColor: color }]}
                >
                  <View style={[s.chip, { backgroundColor: color + '1A', borderColor: color + '55' }]}>
                    <Text style={[s.chipTexto, { color }]}>{p.categoria}</Text>
                  </View>
                  <Text style={s.postTitulo} numberOfLines={2}>
                    {p.titulo}
                  </Text>
                  <Text style={s.postTexto} numberOfLines={3}>
                    {p.contenido}
                  </Text>
                  <View style={s.candado}>
                    <Ionicons name="lock-closed-outline" size={14} color={theme.textSecondary} />
                    <Text style={s.candadoTexto}>Regístrate para leer completo</Text>
                  </View>
                </Pressable>
              );
            })
          )}
        </View>
      </View>

      {/* Vista previa del chat con IA */}
      <View style={s.seccion}>
        <View style={s.seccionCabecera}>
          <View style={{ flex: 1, minWidth: 220 }}>
            <Text style={s.seccionTitulo}>Diagnóstico con IA</Text>
            <Text style={s.seccionSub}>Así responde nuestro asistente cuando le describes una falla de tu moto.</Text>
          </View>
        </View>
        <View style={s.chat}>
          <View style={s.chatCabecera}>
            <View style={s.chatAvatar}>
              <Ionicons name="pulse" size={18} color="#fff" />
            </View>
            <View>
              <Text style={s.chatNombre}>Asistente RidersMX</Text>
              <Text style={s.chatEstado}>● Vista previa</Text>
            </View>
          </View>
          <View style={s.chatCuerpo}>
            <Burbuja ia texto="¡Hola! Soy tu asistente de diagnóstico. Cuéntame qué le pasa a tu moto." s={s} />
            <Burbuja texto="Mi moto truena por el escape al acelerar y pierde fuerza en subidas." s={s} />
            <Burbuja
              ia
              s={s}
              texto={
                'Eso suele indicar una mezcla de aire y gasolina desbalanceada. Las causas más comunes son:\n\n' +
                '1. Filtro de aire sucio u obstruido.\n' +
                '2. Bujía desgastada o con carbón.\n' +
                '3. Carburador o inyector sucio.\n' +
                '4. Fuga en el escape.\n\n' +
                'Te recomiendo empezar revisando el filtro de aire y la bujía; son lo más barato y rápido de cambiar.'
              }
            />
          </View>
          <View style={s.sugerencias}>
            {PREGUNTAS_IA.map((q) => (
              <Pressable key={q} style={s.sugerencia} onPress={() => pedirCuenta('preguntarle a la IA sobre tu moto')}>
                <Text style={s.sugerenciaTexto}>{q}</Text>
              </Pressable>
            ))}
          </View>
          <View style={s.chatEntrada}>
            <TextInput
              value={textoIA}
              onChangeText={setTextoIA}
              onSubmitEditing={() => pedirCuenta('preguntarle a la IA sobre tu moto')}
              placeholder="Escribe tu consulta..."
              placeholderTextColor={theme.textSecondary}
              style={s.chatInput}
            />
            <Pressable style={s.chatEnviar} onPress={() => pedirCuenta('preguntarle a la IA sobre tu moto')}>
              <Ionicons name="send" size={18} color="#fff" />
            </Pressable>
          </View>
        </View>
      </View>

      {/* Llamado final */}
      <View style={s.final}>
        <Text style={s.finalTitulo}>¿Listo para rodar con nosotros?</Text>
        <Text style={s.finalTexto}>Crea tu cuenta en menos de un minuto y empieza a confirmar rodadas, publicar en el foro y diagnosticar tu moto.</Text>
        <Pressable style={[s.botonPri, { alignSelf: 'center' }]} onPress={() => navigation.navigate('Register')}>
          <Ionicons name="person-add-outline" size={18} color="#fff" />
          <Text style={s.botonPriTexto}>Crear cuenta gratis</Text>
        </Pressable>
      </View>

      {/* Aviso: se necesita cuenta */}
      <Modal visible={!!motivo} transparent animationType="fade" onRequestClose={() => setMotivo(null)}>
        <Pressable style={s.fondoModal} onPress={() => setMotivo(null)}>
          <Pressable style={s.modal} onPress={() => {}}>
            <View style={s.modalIcono}>
              <Ionicons name="lock-open-outline" size={30} color={theme.primary} />
            </View>
            <Text style={s.modalTitulo}>Regístrate para continuar</Text>
            <Text style={s.modalTexto}>Necesitas una cuenta de RidersMX para {motivo}. Es gratis y solo toma un minuto.</Text>
            {(
              [
                ['calendar-outline', 'Confirma tu asistencia y recibe recordatorios'],
                ['chatbubbles-outline', 'Publica, comenta y haz ofertas en el foro'],
                ['pulse-outline', 'Pregúntale a la IA por las fallas de tu moto'],
                ['bicycle-outline', 'Guarda tus motos y mantenimientos'],
              ] as [IconName, string][]
            ).map(([icono, texto]) => (
              <View key={texto} style={s.beneficio}>
                <Ionicons name={icono} size={18} color={theme.primary} />
                <Text style={s.beneficioTexto}>{texto}</Text>
              </View>
            ))}
            <Pressable
              style={[s.botonPri, { marginTop: 18, justifyContent: 'center' }]}
              onPress={() => {
                setMotivo(null);
                navigation.navigate('Register');
              }}
            >
              <Text style={s.botonPriTexto}>Crear cuenta gratis</Text>
            </Pressable>
            <Pressable
              style={[s.botonSec, { marginTop: 10, alignItems: 'center' }]}
              onPress={() => {
                setMotivo(null);
                navigation.navigate('Login');
              }}
            >
              <Text style={s.botonSecTexto}>Ya tengo cuenta, iniciar sesión</Text>
            </Pressable>
            <Pressable onPress={() => setMotivo(null)} style={{ marginTop: 12, alignSelf: 'center' }}>
              <Text style={s.seguir}>Seguir explorando</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </ScrollView>
  );
}

function Burbuja({ texto, ia, s }: { texto: string; ia?: boolean; s: ReturnType<typeof estilos> }) {
  return (
    <View style={[s.burbuja, ia ? s.burbujaIA : s.burbujaYo]}>
      <Text style={[s.burbujaTexto, !ia && { color: '#fff' }]}>{texto}</Text>
    </View>
  );
}

const estilos = (theme: ReturnType<typeof useTheme>['theme']) =>
  StyleSheet.create({
    contenedor: { flex: 1, backgroundColor: theme.background },
    contenido: { padding: 20, paddingBottom: 40 },
    hero: {
      borderRadius: 20,
      padding: 28,
      backgroundImage: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 60%, #3b82f6 100%)',
      backgroundColor: '#1e3a8a',
    } as any,
    heroEtiqueta: {
      alignSelf: 'flex-start',
      backgroundColor: 'rgba(255,255,255,0.15)',
      color: '#fff',
      fontSize: 12,
      fontWeight: '700',
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 999,
      overflow: 'hidden',
    },
    heroTitulo: { color: '#fff', fontSize: 30, fontWeight: '800', marginTop: 12, marginBottom: 8 },
    heroTexto: { color: '#cbd5e1', fontSize: 16, lineHeight: 24, maxWidth: 640 },
    heroAcciones: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 20 } as any,
    botonPri: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: theme.primary,
      paddingHorizontal: 18,
      paddingVertical: 12,
      borderRadius: 10,
    } as any,
    botonPriTexto: { color: '#fff', fontWeight: '800', fontSize: 15 },
    botonSecClaro: { paddingHorizontal: 18, paddingVertical: 12, borderRadius: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.5)' },
    botonSecClaroTexto: { color: '#fff', fontWeight: '700', fontSize: 15 },
    botonSec: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.card },
    botonSecTexto: { color: theme.textPrimary, fontWeight: '700', fontSize: 14 },
    seccion: { marginTop: 32 },
    seccionCabecera: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 14 } as any,
    seccionTitulo: { fontSize: 20, fontWeight: '800', color: theme.textPrimary },
    seccionSub: { fontSize: 14, color: theme.textSecondary, marginTop: 2 },
    gridPosts: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 } as any,
    post: {
      flexGrow: 1,
      flexBasis: 260,
      backgroundColor: theme.card,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: theme.border,
      padding: 16,
      gap: 6,
      cursor: 'pointer',
    } as any,
    chip: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, borderWidth: 1 },
    chipTexto: { fontSize: 12, fontWeight: '700' },
    postTitulo: { fontSize: 16, fontWeight: '800', color: theme.textPrimary },
    postTexto: { fontSize: 14, color: theme.textSecondary, lineHeight: 20 },
    candado: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 } as any,
    candadoTexto: { fontSize: 12, color: theme.textSecondary, fontWeight: '600' },
    chat: { backgroundColor: theme.card, borderRadius: 18, borderWidth: 1, borderColor: theme.border, overflow: 'hidden', maxWidth: 760 },
    chatCabecera: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderBottomWidth: 1, borderBottomColor: theme.border } as any,
    chatAvatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: theme.teal, alignItems: 'center', justifyContent: 'center' },
    chatNombre: { fontSize: 15, fontWeight: '800', color: theme.textPrimary },
    chatEstado: { fontSize: 12, color: theme.successText },
    chatCuerpo: { padding: 16, gap: 10, backgroundColor: theme.background } as any,
    burbuja: { maxWidth: '82%', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16 },
    burbujaIA: { alignSelf: 'flex-start', backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border, borderBottomLeftRadius: 4 },
    burbujaYo: { alignSelf: 'flex-end', backgroundColor: theme.primary, borderBottomRightRadius: 4 },
    burbujaTexto: { fontSize: 14, lineHeight: 21, color: theme.textPrimary },
    sugerencias: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16, paddingTop: 12 } as any,
    sugerencia: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.mutedBg },
    sugerenciaTexto: { fontSize: 13, color: theme.textPrimary, fontWeight: '600' },
    chatEntrada: { flexDirection: 'row', gap: 8, padding: 16 } as any,
    chatInput: {
      flex: 1,
      height: 46,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.border,
      paddingHorizontal: 14,
      fontSize: 15,
      color: theme.textPrimary,
      backgroundColor: theme.background,
      outlineStyle: 'none',
    } as any,
    chatEnviar: { width: 46, height: 46, borderRadius: 12, backgroundColor: theme.primary, alignItems: 'center', justifyContent: 'center' },
    final: { marginTop: 36, padding: 28, borderRadius: 20, backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border, alignItems: 'center', gap: 10 } as any,
    finalTitulo: { fontSize: 22, fontWeight: '800', color: theme.textPrimary, textAlign: 'center' },
    finalTexto: { fontSize: 15, color: theme.textSecondary, textAlign: 'center', maxWidth: 520, marginBottom: 6 },
    fondoModal: { flex: 1, backgroundColor: 'rgba(15,23,42,0.6)', alignItems: 'center', justifyContent: 'center', padding: 20 },
    modal: { width: '100%', maxWidth: 440, backgroundColor: theme.card, borderRadius: 20, padding: 26, cursor: 'auto' } as any,
    modalIcono: { width: 60, height: 60, borderRadius: 30, backgroundColor: theme.infoBg, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginBottom: 12 },
    modalTitulo: { fontSize: 22, fontWeight: '800', color: theme.textPrimary, textAlign: 'center' },
    modalTexto: { fontSize: 15, color: theme.textSecondary, textAlign: 'center', marginTop: 6, marginBottom: 16, lineHeight: 22 },
    beneficio: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 5 } as any,
    beneficioTexto: { fontSize: 14, color: theme.textPrimary, flex: 1 },
    seguir: { fontSize: 14, color: theme.textSecondary, fontWeight: '600' },
  });
