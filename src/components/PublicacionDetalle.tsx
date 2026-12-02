// PublicacionDetalle.tsx - Ventana con la publicación completa del foro.
// En "Compra/Venta" muestra las ofertas (pujas) y deja ofertar; el dueño recibe
// una notificación (la crea un trigger en Supabase, ver migración 20261130).
import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, Pressable, Modal, ScrollView, Image, TextInput, ActivityIndicator, Linking } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../services/supabase';
import { useTheme } from '../../assets/theme/ThemeContext';
import { mostrarAviso } from '../utils/webAlert';

export type PublicacionForo = {
  id: string;
  perfil_id: string;
  titulo: string;
  contenido: string;
  categoria: string;
  imagen_url?: string | null;
  created_at?: string;
};

export type AutorForo = { id: string; username?: string | null; nombre_completo?: string | null; avatar_url?: string | null };

type Puja = { id: string; perfil_id: string; monto: number; mensaje: string | null; created_at: string };

// El teléfono viaja dentro del campo "mensaje" de la oferta (sin cambiar la base de datos):
// "Tel: 2221234567 · texto". Así también aparece en la notificación del vendedor.
const PREFIJO_TEL = 'Tel: ';
const SEPARADOR = ' · ';

function separarMensaje(mensaje: string | null): { telefono: string | null; texto: string } {
  if (!mensaje) return { telefono: null, texto: '' };
  const m = mensaje.match(/^Tel: (\+?\d{10,13})(?: · ([\s\S]*))?$/);
  if (!m) return { telefono: null, texto: mensaje };
  return { telefono: m[1], texto: m[2] ?? '' };
}

/** Número para WhatsApp: si son 10 dígitos se antepone 52 (México). */
const numeroWhatsApp = (tel: string) => {
  const d = tel.replace(/\D/g, '');
  return d.length === 10 ? '52' + d : d;
};
const diezDigitos = (tel: string) => tel.replace(/\D/g, '').slice(-10);
const formatoTel = (tel: string) => {
  const d = diezDigitos(tel);
  return `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}`;
};

const pesos = (n: number) =>
  '$' + Number(n).toLocaleString('es-MX', { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + ' MXN';

/** Nombres y fotos de autores: usa la función pública y, si no existe, la tabla perfiles. */
export async function cargarAutores(ids: string[]): Promise<Record<string, AutorForo>> {
  const mapa: Record<string, AutorForo> = {};
  if (ids.length === 0) return mapa;
  const rpc = await supabase.rpc('perfiles_publicos', { p_ids: ids });
  let filas: AutorForo[] = (rpc.data as AutorForo[] | null) ?? [];
  if (rpc.error) {
    const { data } = await supabase.from('perfiles').select('id,username,nombre_completo,avatar_url').in('id', ids);
    filas = (data as AutorForo[] | null) ?? [];
  }
  filas.forEach((a) => (mapa[a.id] = a));
  return mapa;
}

export const nombreAutor = (a?: AutorForo) => a?.username || a?.nombre_completo || 'Rider';

export default function PublicacionDetalle({
  publicacion,
  autor,
  color,
  miId,
  fecha,
  onCerrar,
}: {
  publicacion: PublicacionForo | null;
  autor?: AutorForo;
  color: string;
  miId: string | null;
  fecha: string;
  onCerrar: () => void;
}) {
  const { theme } = useTheme();
  const s = estilos(theme);
  const esVenta = publicacion?.categoria === 'Compra/Venta';
  const esMia = !!publicacion && publicacion.perfil_id === miId;

  const [pujas, setPujas] = useState<Puja[]>([]);
  const [autoresPujas, setAutoresPujas] = useState<Record<string, AutorForo>>({});
  const [cargando, setCargando] = useState(false);
  const [sinTabla, setSinTabla] = useState(false);
  const [monto, setMonto] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [telefono, setTelefono] = useState('');
  const [acepta, setAcepta] = useState(false);

  // Rellena el teléfono con el que el usuario guardó en su perfil.
  useEffect(() => {
    if (!miId) return;
    void supabase
      .from('perfiles')
      .select('telefono')
      .eq('id', miId)
      .maybeSingle()
      .then(({ data }) => {
        const t = (data as { telefono?: string | null } | null)?.telefono;
        if (t) setTelefono(diezDigitos(t));
      });
  }, [miId]);

  const cargarPujas = useCallback(async () => {
    if (!publicacion || publicacion.categoria !== 'Compra/Venta') return;
    setCargando(true);
    setSinTabla(false);
    const { data, error } = await supabase
      .from('foro_pujas')
      .select('id,perfil_id,monto,mensaje,created_at')
      .eq('publicacion_id', publicacion.id)
      .order('monto', { ascending: false });
    if (error) {
      console.warn('No se pudieron cargar las ofertas:', error.message);
      if (/does not exist|could not find|schema cache|42P01|PGRST205/i.test(`${error.code} ${error.message}`)) setSinTabla(true);
      setPujas([]);
    } else {
      const lista = (data ?? []) as Puja[];
      setPujas(lista);
      setAutoresPujas(await cargarAutores([...new Set(lista.map((p) => p.perfil_id))]));
    }
    setCargando(false);
  }, [publicacion]);

  useEffect(() => {
    setMonto('');
    setMensaje('');
    void cargarPujas();
  }, [cargarPujas]);

  const mayor = pujas[0]?.monto ?? 0;

  const enviarOferta = async () => {
    if (!publicacion) return;
    const valor = Number(monto.replace(/[^0-9.]/g, ''));
    if (!miId) {
      mostrarAviso('Inicia sesión', 'Necesitas iniciar sesión para hacer una oferta.', 'aviso');
      return;
    }
    if (!valor || valor <= 0) {
      mostrarAviso('Monto inválido', 'Escribe cuánto ofreces, por ejemplo 15000.', 'error');
      return;
    }
    if (mayor && valor <= mayor) {
      mostrarAviso('Oferta muy baja', `Tu oferta debe ser mayor a la oferta actual de ${pesos(mayor)}.`, 'error');
      return;
    }
    const tel = telefono.replace(/\D/g, '');
    if (tel.length !== 10) {
      mostrarAviso('Teléfono inválido', 'Escribe tu número de teléfono a 10 dígitos para que el vendedor pueda contactarte.', 'error');
      return;
    }
    if (!acepta) {
      mostrarAviso('Falta tu autorización', 'Marca la casilla para aceptar que tu número se envíe al vendedor.', 'aviso');
      return;
    }
    const texto = mensaje.trim();
    setEnviando(true);
    const { error } = await supabase.from('foro_pujas').insert({
      publicacion_id: publicacion.id,
      perfil_id: miId,
      monto: valor,
      mensaje: (PREFIJO_TEL + tel + (texto ? SEPARADOR + texto : '')).slice(0, 300),
    });
    setEnviando(false);
    if (error) {
      console.error('Error al enviar la oferta:', error);
      if (/does not exist|could not find|schema cache|42P01|PGRST205/i.test(`${error.code} ${error.message}`)) {
        setSinTabla(true);
        mostrarAviso('Ofertas no activadas', 'Falta ejecutar el script de pujas en Supabase.', 'error');
      } else {
        mostrarAviso('No se pudo enviar la oferta', error.message, 'error');
      }
      return;
    }
    setMonto('');
    setMensaje('');
    setAcepta(false);
    mostrarAviso(
      '¡Oferta enviada!',
      `Ofreciste ${pesos(valor)}. El vendedor recibirá una notificación con tu número para contactarte.`,
      'exito',
      6000,
    );
    void cargarPujas();
  };

  // Retirar la oferta propia (también borra el número que se compartió).
  const retirarOferta = async (p: Puja) => {
    const { error } = await supabase.from('foro_pujas').delete().eq('id', p.id);
    if (error) {
      mostrarAviso('No se pudo retirar la oferta', error.message, 'error');
      return;
    }
    mostrarAviso('Oferta retirada', 'Tu oferta y tu número ya no aparecen en la publicación.', 'info');
    void cargarPujas();
  };

  const abrirEnlace = (url: string) => {
    if (typeof window !== 'undefined') window.open(url, '_blank', 'noopener');
    else void Linking.openURL(url);
  };

  if (!publicacion) return null;
  const nombre = nombreAutor(autor);

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onCerrar}>
      <Pressable style={s.fondo} onPress={onCerrar}>
        <Pressable style={s.caja} onPress={() => {}}>
          <ScrollView contentContainerStyle={{ padding: 24 }}>
            <View style={s.cabecera}>
              {autor?.avatar_url ? (
                <Image source={{ uri: autor.avatar_url }} style={s.avatar} />
              ) : (
                <View style={[s.avatar, { backgroundColor: color, alignItems: 'center', justifyContent: 'center' }]}>
                  <Text style={s.avatarLetra}>{nombre.charAt(0).toUpperCase()}</Text>
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={s.autor}>@{nombre}{esMia ? '  · Tú' : ''}</Text>
                <Text style={s.fecha}>{fecha}</Text>
              </View>
              <View style={[s.etiqueta, { backgroundColor: color + '1A', borderColor: color + '55' }]}>
                <Text style={[s.etiquetaTexto, { color }]}>{publicacion.categoria}</Text>
              </View>
              <Pressable onPress={onCerrar} style={s.cerrar} aria-label="Cerrar publicación">
                <Ionicons name="close" size={22} color={theme.textPrimary} />
              </Pressable>
            </View>

            <Text style={s.titulo}>{publicacion.titulo}</Text>
            {!!publicacion.imagen_url && (
              <Image source={{ uri: publicacion.imagen_url }} style={s.imagen} resizeMode="cover" />
            )}
            <Text style={s.contenido}>{publicacion.contenido}</Text>

            {esVenta && (
              <View style={s.ofertas}>
                <View style={s.ofertasCabecera}>
                  <Ionicons name="pricetags-outline" size={20} color={color} />
                  <Text style={s.ofertasTitulo}>Ofertas</Text>
                  {pujas.length > 0 && <Text style={s.ofertasConteo}>{pujas.length}</Text>}
                </View>

                {sinTabla ? (
                  <Text style={s.nota}>
                    Las ofertas aún no están activadas en la base de datos (falta ejecutar el script de pujas en Supabase).
                  </Text>
                ) : cargando ? (
                  <ActivityIndicator color={theme.primary} style={{ marginVertical: 12 }} />
                ) : (
                  <>
                    {pujas.length > 0 ? (
                      <View style={[s.mejor, { borderColor: color }]}>
                        <Text style={s.mejorEtiqueta}>Oferta más alta</Text>
                        <Text style={[s.mejorMonto, { color }]}>{pesos(mayor)}</Text>
                        <Text style={s.mejorAutor}>por @{nombreAutor(autoresPujas[pujas[0].perfil_id])}</Text>
                      </View>
                    ) : (
                      <Text style={s.nota}>{esMia ? 'Aún no recibes ofertas.' : 'Nadie ha ofertado todavía. ¡Sé el primero!'}</Text>
                    )}

                    {pujas.map((p, i) => {
                      const { telefono: tel, texto } = separarMensaje(p.mensaje);
                      const esPropia = p.perfil_id === miId;
                      const quien = nombreAutor(autoresPujas[p.perfil_id]);
                      // El teléfono solo se muestra al vendedor y a quien hizo la oferta.
                      const verContacto = !!tel && (esMia || esPropia);
                      return (
                        <View key={p.id} style={s.puja}>
                          <Text style={s.pujaPos}>#{i + 1}</Text>
                          <View style={{ flex: 1 }}>
                            <Text style={s.pujaAutor}>
                              @{quien}
                              {esPropia ? '  · Tú' : ''}
                            </Text>
                            {!!texto && <Text style={s.pujaMensaje}>{texto}</Text>}
                            {verContacto && (
                              <View style={s.contacto}>
                                <Ionicons name="call-outline" size={14} color={theme.textSecondary} />
                                <Text style={s.contactoTel}>{formatoTel(tel!)}</Text>
                                {esMia && (
                                  <>
                                    <Pressable
                                      style={[s.botonContacto, { backgroundColor: '#16a34a' }]}
                                      onPress={() =>
                                        abrirEnlace(
                                          `https://wa.me/${numeroWhatsApp(tel!)}?text=${encodeURIComponent(
                                            `Hola @${quien}, vi tu oferta de ${pesos(p.monto)} en RidersMX por "${publicacion.titulo}".`,
                                          )}`,
                                        )
                                      }
                                    >
                                      <Ionicons name="logo-whatsapp" size={14} color="#fff" />
                                      <Text style={s.botonContactoTexto}>WhatsApp</Text>
                                    </Pressable>
                                    <Pressable
                                      style={[s.botonContacto, { backgroundColor: theme.primary }]}
                                      onPress={() => abrirEnlace(`tel:+${numeroWhatsApp(tel!)}`)}
                                    >
                                      <Ionicons name="call" size={14} color="#fff" />
                                      <Text style={s.botonContactoTexto}>Llamar</Text>
                                    </Pressable>
                                  </>
                                )}
                              </View>
                            )}
                            {esPropia && (
                              <Pressable onPress={() => void retirarOferta(p)}>
                                <Text style={s.retirar}>Retirar mi oferta</Text>
                              </Pressable>
                            )}
                          </View>
                          <Text style={s.pujaMonto}>{pesos(p.monto)}</Text>
                        </View>
                      );
                    })}

                    {esMia ? (
                      <>
                        <Text style={[s.nota, { marginTop: 10 }]}>
                          Es tu publicación: cuando alguien oferte te llegará una notificación (campana de arriba) con su número
                          para que lo contactes por WhatsApp o llamada.
                        </Text>
                        <View style={s.seguridad}>
                          <Ionicons name="shield-checkmark-outline" size={18} color="#b45309" />
                          <Text style={s.seguridadTexto}>
                            Por tu seguridad: reúnanse en un lugar público y no recibas ni hagas depósitos antes de ver la moto.
                          </Text>
                        </View>
                      </>
                    ) : (
                      <View style={s.formulario}>
                        <Text style={s.formTitulo}>Haz tu oferta</Text>
                        <View style={s.campoMonto}>
                          <Text style={s.signo}>$</Text>
                          <TextInput
                            value={monto}
                            onChangeText={setMonto}
                            placeholder={mayor ? `Más de ${Number(mayor).toLocaleString('es-MX')}` : 'Ej. 15000'}
                            placeholderTextColor={theme.textSecondary}
                            keyboardType="numeric"
                            style={s.input}
                          />
                          <Text style={s.moneda}>MXN</Text>
                        </View>
                        <TextInput
                          value={mensaje}
                          onChangeText={setMensaje}
                          placeholder="Mensaje para el vendedor (opcional)"
                          placeholderTextColor={theme.textSecondary}
                          maxLength={250}
                          style={[s.campoMensaje, s.input]}
                        />
                        <View style={s.campoMonto}>
                          <Ionicons name="call-outline" size={18} color={theme.textSecondary} style={{ marginRight: 8 }} />
                          <TextInput
                            value={telefono}
                            onChangeText={(v) => setTelefono(v.replace(/\D/g, '').slice(0, 10))}
                            placeholder="Tu teléfono (10 dígitos)"
                            placeholderTextColor={theme.textSecondary}
                            keyboardType="phone-pad"
                            style={s.input}
                          />
                        </View>

                        {/* Advertencia: el número se comparte con el vendedor */}
                        <View style={s.advertencia}>
                          <Ionicons name="warning-outline" size={20} color="#b45309" />
                          <Text style={s.advertenciaTexto}>
                            Al ofertar, tu número de teléfono se enviará al vendedor junto con tu oferta para que se ponga en
                            contacto contigo. Si retiras tu oferta, tu número también se elimina.
                          </Text>
                        </View>
                        <Pressable
                          style={s.casilla}
                          onPress={() => setAcepta((v) => !v)}
                          aria-label="Acepto compartir mi número con el vendedor"
                        >
                          <View style={[s.cuadro, acepta && { backgroundColor: color, borderColor: color }]}>
                            {acepta && <Ionicons name="checkmark" size={16} color="#fff" />}
                          </View>
                          <Text style={s.casillaTexto}>
                            Acepto que mi número de teléfono se envíe al vendedor junto con mi oferta para que me contacte.
                          </Text>
                        </Pressable>

                        <Pressable
                          style={[s.botonOferta, { backgroundColor: color }, (enviando || !acepta) && { opacity: 0.6 }]}
                          onPress={() => void enviarOferta()}
                          disabled={enviando}
                        >
                          {enviando ? (
                            <ActivityIndicator color="#fff" />
                          ) : (
                            <>
                              <Ionicons name="hammer-outline" size={18} color="#fff" />
                              <Text style={s.botonOfertaTexto}>Enviar oferta</Text>
                            </>
                          )}
                        </Pressable>
                      </View>
                    )}
                  </>
                )}
              </View>
            )}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const estilos = (theme: ReturnType<typeof useTheme>['theme']) =>
  StyleSheet.create({
    fondo: { flex: 1, backgroundColor: 'rgba(15,23,42,0.6)', alignItems: 'center', justifyContent: 'center', padding: 20 },
    caja: { width: '100%', maxWidth: 680, maxHeight: '92%', backgroundColor: theme.card, borderRadius: 20, overflow: 'hidden', cursor: 'auto' } as any,
    cabecera: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 } as any,
    avatar: { width: 46, height: 46, borderRadius: 23 },
    avatarLetra: { color: '#fff', fontWeight: '800', fontSize: 18 },
    autor: { fontSize: 15, fontWeight: '700', color: theme.textPrimary },
    fecha: { fontSize: 12, color: theme.textSecondary },
    etiqueta: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, borderWidth: 1 },
    etiquetaTexto: { fontSize: 12, fontWeight: '700' },
    cerrar: { padding: 6, marginLeft: 4 },
    titulo: { fontSize: 24, fontWeight: '800', color: theme.textPrimary, marginBottom: 12 },
    imagen: { width: '100%', height: 280, borderRadius: 14, marginBottom: 14, backgroundColor: theme.mutedBg },
    contenido: { fontSize: 16, lineHeight: 24, color: theme.textPrimary },
    ofertas: { marginTop: 22, paddingTop: 18, borderTopWidth: 1, borderTopColor: theme.border },
    ofertasCabecera: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 } as any,
    ofertasTitulo: { fontSize: 18, fontWeight: '800', color: theme.textPrimary },
    ofertasConteo: {
      backgroundColor: theme.mutedBg,
      color: theme.textSecondary,
      fontWeight: '700',
      fontSize: 12,
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 999,
    },
    nota: { fontSize: 14, color: theme.textSecondary },
    mejor: { borderWidth: 2, borderRadius: 14, padding: 14, alignItems: 'center', marginBottom: 12 },
    mejorEtiqueta: { fontSize: 12, fontWeight: '700', color: theme.textSecondary, textTransform: 'uppercase', letterSpacing: 1 },
    mejorMonto: { fontSize: 28, fontWeight: '900', marginVertical: 2 },
    mejorAutor: { fontSize: 13, color: theme.textSecondary },
    puja: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: theme.divider,
    } as any,
    pujaPos: { fontSize: 13, fontWeight: '800', color: theme.textSecondary, width: 26 },
    pujaAutor: { fontSize: 14, fontWeight: '700', color: theme.textPrimary },
    pujaMensaje: { fontSize: 13, color: theme.textSecondary, marginTop: 2 },
    pujaMonto: { fontSize: 15, fontWeight: '800', color: theme.textPrimary },
    formulario: { marginTop: 16, gap: 10, backgroundColor: theme.background, borderRadius: 14, padding: 14 } as any,
    formTitulo: { fontSize: 15, fontWeight: '800', color: theme.textPrimary },
    campoMonto: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.card,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 10,
      paddingHorizontal: 12,
      height: 48,
    },
    signo: { fontSize: 18, fontWeight: '800', color: theme.textSecondary, marginRight: 6 },
    moneda: { fontSize: 13, fontWeight: '700', color: theme.textSecondary },
    input: { flex: 1, fontSize: 16, color: theme.textPrimary, outlineStyle: 'none' } as any,
    campoMensaje: {
      flex: 0,
      backgroundColor: theme.card,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 10,
      paddingHorizontal: 12,
      height: 46,
    },
    botonOferta: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      height: 48,
      borderRadius: 10,
    } as any,
    botonOfertaTexto: { color: '#fff', fontSize: 16, fontWeight: '800' },
    advertencia: {
      flexDirection: 'row',
      gap: 10,
      backgroundColor: '#fffbeb',
      borderWidth: 1,
      borderColor: '#fcd34d',
      borderRadius: 10,
      padding: 12,
    } as any,
    advertenciaTexto: { flex: 1, fontSize: 13, lineHeight: 19, color: '#92400e' },
    casilla: { flexDirection: 'row', alignItems: 'center', gap: 10, cursor: 'pointer' } as any,
    cuadro: {
      width: 22,
      height: 22,
      borderRadius: 6,
      borderWidth: 2,
      borderColor: theme.textSecondary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    casillaTexto: { flex: 1, fontSize: 13, color: theme.textPrimary },
    contacto: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 6 } as any,
    contactoTel: { fontSize: 14, fontWeight: '700', color: theme.textPrimary },
    botonContacto: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 8,
    } as any,
    botonContactoTexto: { color: '#fff', fontSize: 12, fontWeight: '800' },
    retirar: { fontSize: 12, fontWeight: '700', color: theme.dangerText, marginTop: 6 },
    seguridad: {
      flexDirection: 'row',
      gap: 10,
      marginTop: 12,
      backgroundColor: '#fffbeb',
      borderWidth: 1,
      borderColor: '#fcd34d',
      borderRadius: 10,
      padding: 12,
    } as any,
    seguridadTexto: { flex: 1, fontSize: 13, lineHeight: 19, color: '#92400e' },
  });
