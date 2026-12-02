import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Alert, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MultiAccountService } from '../../services/MultiAccountService';
import { useTheme } from '../../../assets/theme/ThemeContext';

export default function MenuScreen({ navigation }: any) {
  const { theme } = useTheme();
  const styles = createStyles(theme);

  // SECCIÓN 1: Sobre mí
  const seccionSobreMi = [
    { id: 'Perfil', icon: 'person-outline', label: 'Mi Perfil', color: theme.violet },
    { id: 'MisMotos', icon: 'bicycle-outline', label: 'Mi Garaje', color: theme.primary },
    { id: 'Calendario', icon: 'calendar-outline', label: 'Mi Agenda', color: theme.dangerText },
  ];

  // SECCIÓN 2: Comunidad
  const seccionComunidad = [
    { id: 'Foro', icon: 'chatbubbles-outline', label: 'Foro de Riders', color: theme.successText },
    { id: 'Resenas', icon: 'star-outline', label: 'Mis Reseñas', color: theme.star },
    { id: 'Mantenimiento', icon: 'build-outline', label: 'Mantenimiento', color: theme.pink },
    { id: 'Diagnostico', icon: 'pulse-outline', label: 'Diagnóstico', color: theme.teal },
  ];

  // SECCIÓN: Seguridad vial
  const seccionSeguridadVial = [
    { id: 'PreRideChecklist', icon: 'checkbox-outline', label: 'Checklist pre-rodada', color: theme.successText },
    { id: 'EmergencyServices', icon: 'call-outline', label: 'Auxilio en carretera', color: theme.dangerText },
    { id: 'FuelRangeCalculator', icon: 'speedometer-outline', label: 'Calculadora de autonomía', color: theme.primary },
    { id: 'DiarioRutas', icon: 'map-outline', label: 'Diario de rutas', color: theme.primary },
  ];

  // SECCIÓN 3: Ajustes y ayuda
  const seccionAjustesAyuda = [
    { id: 'Ayuda', icon: 'help-circle-outline', label: 'Ayuda y Soporte', color: theme.cyan },
    { id: 'Configuracion', icon: 'settings-outline', label: 'Configuración', color: theme.textSecondary },
  ];

  // FUNCIÓN: Cierre de sesión adaptable a Web y Móvil
  const handleCerrarSesion = () => {
    const ejecutarCierre = async () => {
      try {
        const nextAccountId = await MultiAccountService.signOutActiveAccount();
        navigation.reset({ index: 0, routes: [{ name: nextAccountId ? 'MainApp' : 'Login' }] });
      } catch (error: any) {
        const mensajeError = 'No se pudo cerrar la sesión: ' + error.message;
        if (Platform.OS === 'web') {
          window.alert(mensajeError);
        } else {
          Alert.alert('Error', mensajeError);
        }
      }
    };

    if (Platform.OS === 'web') {
      const confirmar = window.confirm('¿Estás segura de que deseas salir de tu cuenta?');
      if (confirmar) ejecutarCierre();
    } else {
      Alert.alert(
        'Cerrar Sesión',
        '¿Estás segura de que deseas salir de tu cuenta?',
        [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Sí, salir', style: 'destructive', onPress: ejecutarCierre }
        ]
      );
    }
  };

  // Componente reutilizable para renderizar opciones con navegación directa
  const renderItem = (item: any, isLast: boolean) => (
    <TouchableOpacity 
      key={item.id} 
      style={[styles.opcion, isLast && styles.opcionSinBorde]}
      onPress={() => navigation.navigate(item.id)}
    >
      <View style={[styles.iconContainer, { backgroundColor: item.color + '15' }]}>
        <Ionicons name={item.icon as any} size={22} color={item.color} />
      </View>
      <Text style={styles.opcionLabel}>{item.label}</Text>
      <Ionicons name="chevron-forward" size={20} color={theme.iconSecondary} />
    </TouchableOpacity>
  );

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <Text style={styles.tituloMenu}>Menú</Text>
      </View>

      {/* BLOQUE 1: Sobre mí */}
      <Text style={styles.seccionTitulo}>Sobre mí</Text>
      <View style={styles.tarjetaSeccion}>
        {seccionSobreMi.map((item, index) => 
          renderItem(item, index === seccionSobreMi.length - 1)
        )}
      </View>

      {/* BLOQUE 2: Comunidad */}
      <Text style={styles.seccionTitulo}>Comunidad</Text>
      <View style={styles.tarjetaSeccion}>
        {seccionComunidad.map((item, index) => 
          renderItem(item, index === seccionComunidad.length - 1)
        )}
      </View>

      {/* BLOQUE: Seguridad vial */}
      <Text style={styles.seccionTitulo}>Seguridad vial</Text>
      <View style={styles.tarjetaSeccion}>
        {seccionSeguridadVial.map((item, index) =>
          renderItem(item, index === seccionSeguridadVial.length - 1)
        )}
      </View>

      {/* BLOQUE 3: Ajustes y ayuda */}
      <Text style={styles.seccionTitulo}>Ajustes y ayuda</Text>
      <View style={styles.tarjetaSeccion}>
        {seccionAjustesAyuda.map((item, index) => 
          renderItem(item, index === seccionAjustesAyuda.length - 1)
        )}
      </View>

      {/* Botón de Cerrar Sesión */}
      <TouchableOpacity 
        style={styles.botonCerrarSesion}
        onPress={handleCerrarSesion}
      >
        <Ionicons name="log-out-outline" size={24} color={theme.dangerText} />
        <Text style={styles.textoCerrarSesion}>Cerrar Sesión</Text>
      </TouchableOpacity>

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const createStyles = (theme: ReturnType<typeof useTheme>['theme']) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background, paddingHorizontal: 20 },
  header: { marginTop: 60, marginBottom: 20 },
  tituloMenu: { fontSize: 28, fontWeight: 'bold', color: theme.textPrimary },
  seccionTitulo: { fontSize: 14, fontWeight: 'bold', color: theme.textSecondary, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 10, marginTop: 15, marginLeft: 5 },
  tarjetaSeccion: { backgroundColor: theme.card, borderRadius: 20, paddingHorizontal: 15, marginBottom: 20, shadowColor: theme.shadow, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 10, elevation: 3 },
  opcion: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: theme.divider },
  opcionSinBorde: { borderBottomWidth: 0 },
  iconContainer: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginRight: 15 },
  opcionLabel: { flex: 1, fontSize: 16, fontWeight: '500', color: theme.textPrimary },
  botonCerrarSesion: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: theme.dangerBg, paddingVertical: 16, borderRadius: 16, marginTop: 10, borderWidth: 1, borderColor: theme.dangerBorder },
  textoCerrarSesion: { marginLeft: 10, fontSize: 16, fontWeight: 'bold', color: theme.dangerText }
});