// ForoScreen.tsx - Muro del foro: muestra las publicaciones que la comunidad crea
// en "Nueva publicación" (ForoCrearPublicacion), con búsqueda y filtro por categoría.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, TextInput, ActivityIndicator, Image } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../services/supabase';
import { useTheme } from '../../../assets/theme/ThemeContext';
import PublicacionDetalle, { cargarAutores } from '../../components/PublicacionDetalle';

type Publicacion = {
  id: string | number;
  perfil_id: string;
  titulo: string;
  contenido: string;
  categoria: string;
  created_at?: string;
};

type Autor = { id: string; username?: string | null; nombre_completo?: string | null; avatar_url?: string | null };

const CATEGORIAS = ['Todas', 'Rutas', 'Mecánica', 'Compra/Venta', 'Off-Topic'];

const COLOR_CATEGORIA: Record<string, string> = {
  Rutas: '#059669',
  'Mecánica': '#d97706',
  'Compra/Venta': '#2563eb',
  'Off-Topic': '#7c3aed',
};

function hace(fecha?: string): string {
  if (!fecha) return '';
  const seg = Math.floor((Date.now() - new Date(fecha).getTime()) / 1000);
  if (seg < 60) return 'hace un momento';
  const min = Math.floor(seg / 60);
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.floor(h / 24);
  if (d < 7) return `hace ${d} ${d === 1 ? 'día' : 'días'}`;
  return new Date(fecha).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function ForoScreen({ navigation, route }: any) {
  const { theme } = useTheme();
  const s = estilos(theme);

  const [publicaciones, setPublicaciones] = useState<Publicacion[]>([]);
  const [autores, setAutores] = useState<Record<string, Autor>>({});
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [categoria, setCategoria] = useState('Todas');
  const [busqueda, setBusqueda] = useState('');
  const [miId, setMiId] = useState<string | null>(null);
  const [abierta, setAbierta] = useState<Publicacion | null>(null);

  // Si se llega desde una notificación, abre esa publicación.
  const publicacionPedida: string | undefined = route?.params?.publicacionId;
  useEffect(() => {
    if (!publicacionPedida || publicaciones.length === 0) return;
    const p = publicaciones.find((x) => String(x.id) === String(publicacionPedida));
    if (p) setAbierta(p);
    navigation.setParams({ publicacionId: undefined });
  }, [publicacionPedida, publicaciones, navigation]);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const { data: sesion } = await supabase.auth.getSession();
      setMiId(sesion.session?.user.id ?? null);

      let { data, error: err } = await supabase
        .from('foro_publicaciones')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);
      // Si la tabla no tuviera "created_at", se cargan sin ordenar.
      if (err && /created_at/i.test(err.message)) {
        ({ data, error: err } = await supabase.from('foro_publicaciones').select('*').limit(100));
      }
      if (err) throw err;

      const lista = (data ?? []) as Publicacion[];
      setPublicaciones(lista);

      const ids = [...new Set(lista.map((p) => p.perfil_id).filter(Boolean))];
      setAutores(await cargarAutores(ids));
    } catch (e: any) {
      console.error('Error al cargar el foro:', e);
      setError(e?.message ?? 'No se pudieron cargar las publicaciones.');
    } finally {
      setCargando(false);
    }
  }, []);

  // Recarga al entrar a la pantalla (por ejemplo, al volver de crear una publicación).
  useFocusEffect(
    useCallback(() => {
      void cargar();
    }, [cargar]),
  );

  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return publicaciones.filter(
      (p) =>
        (categoria === 'Todas' || p.categoria === categoria) &&
        (!q || `${p.titulo} ${p.contenido}`.toLowerCase().includes(q)),
    );
  }, [publicaciones, categoria, busqueda]);

  const conteo = (cat: string) =>
    cat === 'Todas' ? publicaciones.length : publicaciones.filter((p) => p.categoria === cat).length;

  return (
    <ScrollView style={s.contenedor} contentContainerStyle={s.contenido}>
      {/* Encabezado */}
      <View style={s.encabezado}>
        <View style={{ flex: 1, minWidth: 220 }}>
          <Text style={s.titulo}>Foro de riders</Text>
          <Text style={s.subtitulo}>Rutas, mecánica, compra/venta y más: lo que comparte la comunidad.</Text>
        </View>
        <Pressable style={s.botonNuevo} onPress={() => navigation.navigate('ForoCrearPublicacion')}>
          <Ionicons name="create-outline" size={18} color="#fff" />
          <Text style={s.botonNuevoTexto}>Nueva publicación</Text>
        </Pressable>
      </View>

      {/* Búsqueda */}
      <View style={s.buscador}>
        <Ionicons name="search" size={18} color={theme.textSecondary} />
        <TextInput
          value={busqueda}
          onChangeText={setBusqueda}
          placeholder="Buscar publicaciones..."
          placeholderTextColor={theme.textSecondary}
          style={s.buscadorInput}
        />
        {busqueda.length > 0 && (
          <Pressable onPress={() => setBusqueda('')}>
            <Ionicons name="close-circle" size={18} color={theme.textSecondary} />
          </Pressable>
        )}
      </View>

      {/* Categorías */}
      <View style={s.chips}>
        {CATEGORIAS.map((cat) => {
          const activo = categoria === cat;
          const color = COLOR_CATEGORIA[cat] ?? theme.primary;
          return (
            <Pressable
              key={cat}
              onPress={() => setCategoria(cat)}
              style={[s.chip, activo && { backgroundColor: color, borderColor: color }]}
            >
              <Text style={[s.chipTexto, activo && { color: '#fff' }]}>
                {cat} {!cargando && `(${conteo(cat)})`}
              </Text>
            </Pressable>
          );
        })}
        <Pressable onPress={() => void cargar()} style={s.recargar} aria-label="Recargar publicaciones">
          <Ionicons name="refresh" size={18} color={theme.primary} />
        </Pressable>
      </View>

      {/* Estados */}
      {cargando ? (
        <View style={s.estado}>
          <ActivityIndicator size="large" color={theme.primary} />
          <Text style={s.estadoTexto}>Cargando publicaciones...</Text>
        </View>
      ) : error ? (
        <View style={s.estado}>
          <Ionicons name="alert-circle-outline" size={40} color={theme.dangerText} />
          <Text style={s.estadoTitulo}>No se pudieron cargar las publicaciones</Text>
          <Text style={s.estadoTexto}>{error}</Text>
          <Pressable style={s.botonSec} onPress={() => void cargar()}>
            <Text style={s.botonSecTexto}>Reintentar</Text>
          </Pressable>
        </View>
      ) : visibles.length === 0 ? (
        <View style={s.estado}>
          <Ionicons name="chatbubbles-outline" size={44} color={theme.iconSecondary} />
          <Text style={s.estadoTitulo}>
            {publicaciones.length === 0 ? 'Aún no hay publicaciones' : 'No hay publicaciones con ese filtro'}
          </Text>
          <Text style={s.estadoTexto}>
            {publicaciones.length === 0 ? '¡Sé el primero en compartir algo con la comunidad!' : 'Prueba con otra categoría o búsqueda.'}
          </Text>
          {publicaciones.length === 0 && (
            <Pressable style={s.botonNuevo} onPress={() => navigation.navigate('ForoCrearPublicacion')}>
              <Ionicons name="create-outline" size={18} color="#fff" />
              <Text style={s.botonNuevoTexto}>Crear publicación</Text>
            </Pressable>
          )}
        </View>
      ) : (
        visibles.map((p) => {
          const autor = autores[p.perfil_id];
          const nombre = autor?.username || autor?.nombre_completo || 'Rider';
          const color = COLOR_CATEGORIA[p.categoria] ?? theme.primary;
          const clave = String(p.id);
          return (
            <Pressable
              key={clave}
              onPress={() => setAbierta(p)}
              style={({ hovered }: any) => [s.tarjeta, hovered && s.tarjetaHover]}
              aria-label={`Abrir publicación ${p.titulo}`}
            >
              <View style={s.autorFila}>
                {autor?.avatar_url ? (
                  <Image source={{ uri: autor.avatar_url }} style={s.avatar} />
                ) : (
                  <View style={[s.avatar, { backgroundColor: color, alignItems: 'center', justifyContent: 'center' }]}>
                    <Text style={s.avatarLetra}>{nombre.charAt(0).toUpperCase()}</Text>
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={s.autorNombre}>
                    @{nombre}
                    {p.perfil_id === miId ? <Text style={s.tuyo}>  · Tú</Text> : null}
                  </Text>
                  <Text style={s.fecha}>{hace(p.created_at)}</Text>
                </View>
                <View style={[s.etiqueta, { backgroundColor: color + '1A', borderColor: color + '55' }]}>
                  <Text style={[s.etiquetaTexto, { color }]}>{p.categoria}</Text>
                </View>
              </View>
              <Text style={s.tarjetaTitulo}>{p.titulo}</Text>
              <Text style={s.tarjetaContenido} numberOfLines={3}>
                {p.contenido}
              </Text>
              <View style={s.pieTarjeta}>
                {p.categoria === 'Compra/Venta' && (
                  <View style={[s.etiqueta, { backgroundColor: color, borderColor: color }]}>
                    <Text style={[s.etiquetaTexto, { color: '#fff' }]}>
                      {p.perfil_id === miId ? 'Ver ofertas' : 'Hacer oferta'}
                    </Text>
                  </View>
                )}
                <Text style={[s.verMas, { color: theme.primary, marginLeft: 'auto' } as any]}>Ver publicación →</Text>
              </View>
            </Pressable>
          );
        })
      )}

      {abierta && (
        <PublicacionDetalle
          publicacion={{ ...abierta, id: String(abierta.id) }}
          autor={autores[abierta.perfil_id]}
          color={COLOR_CATEGORIA[abierta.categoria] ?? theme.primary}
          miId={miId}
          fecha={hace(abierta.created_at)}
          onCerrar={() => setAbierta(null)}
        />
      )}
    </ScrollView>
  );
}

const estilos = (theme: ReturnType<typeof useTheme>['theme']) =>
  StyleSheet.create({
    contenedor: { flex: 1, backgroundColor: theme.background },
    contenido: { padding: 20, paddingBottom: 40, width: '100%', maxWidth: 900, alignSelf: 'center' },
    encabezado: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 16 } as any,
    titulo: { fontSize: 26, fontWeight: '800', color: theme.textPrimary },
    subtitulo: { fontSize: 14, color: theme.textSecondary, marginTop: 2 },
    botonNuevo: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: theme.primary,
      paddingHorizontal: 16,
      paddingVertical: 11,
      borderRadius: 10,
    } as any,
    botonNuevoTexto: { color: '#fff', fontWeight: '700', fontSize: 14 },
    buscador: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: theme.card,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 12,
      paddingHorizontal: 14,
      height: 46,
      marginBottom: 12,
    } as any,
    buscadorInput: { flex: 1, fontSize: 15, color: theme.textPrimary, outlineStyle: 'none' } as any,
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 18, alignItems: 'center' } as any,
    chip: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.card,
    },
    chipTexto: { fontSize: 13, fontWeight: '600', color: theme.textPrimary },
    recargar: { marginLeft: 'auto', padding: 8, borderRadius: 999, backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border } as any,
    estado: { alignItems: 'center', paddingVertical: 48, gap: 10 } as any,
    estadoTitulo: { fontSize: 17, fontWeight: '700', color: theme.textPrimary, textAlign: 'center' },
    estadoTexto: { fontSize: 14, color: theme.textSecondary, textAlign: 'center', maxWidth: 420 },
    botonSec: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: theme.border, marginTop: 6 },
    botonSecTexto: { fontWeight: '700', color: theme.textPrimary },
    tarjeta: {
      backgroundColor: theme.card,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: theme.border,
      padding: 18,
      marginBottom: 14,
    },
    autorFila: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 } as any,
    avatar: { width: 42, height: 42, borderRadius: 21 },
    avatarLetra: { color: '#fff', fontWeight: '800', fontSize: 17 },
    autorNombre: { fontSize: 15, fontWeight: '700', color: theme.textPrimary },
    tuyo: { fontSize: 13, fontWeight: '600', color: theme.primary },
    fecha: { fontSize: 12, color: theme.textSecondary, marginTop: 1 },
    etiqueta: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, borderWidth: 1 },
    etiquetaTexto: { fontSize: 12, fontWeight: '700' },
    tarjetaTitulo: { fontSize: 18, fontWeight: '800', color: theme.textPrimary, marginBottom: 6 },
    tarjetaContenido: { fontSize: 15, lineHeight: 22, color: theme.textPrimary },
    verMas: { fontWeight: '700', fontSize: 14 },
    tarjetaHover: { borderColor: theme.primary, boxShadow: '0 10px 26px rgba(15,23,42,0.10)' } as any,
    pieTarjeta: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 } as any,
  });
