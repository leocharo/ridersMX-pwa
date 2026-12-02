import React, { useEffect, useRef, useState } from 'react';
import WebShell from './WebShell'; // PWA: barra de navegación tipo página web
import { Animated, Platform } from 'react-native';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { navigationRef } from '../utils/helper/navigationRef';

// Estilo y colores
import { useTheme } from '../../assets/theme/ThemeContext';


// ============================================================================
// ZONA DE IMPORTACIONES: CARO
// ============================================================================
import LoginScreen from '../screens/auth/LoginScreen';
import RegisterScreen from '../screens/auth/RegisterScreen';
import OnboardingScreen from '../screens/main/OnboardingScreen';
import InvitadoScreen from '../screens/main/InvitadoScreen'; // PWA: vista sin iniciar sesión

import InicioScreen from '../screens/main/InicioScreen';
import MenuScreen from '../screens/main/MenuScreen';
import PerfilScreen from '../screens/main/PerfilScreen';

import AyudaScreen from '../screens/main/AyudaScreen';
import ConfiguracionScreen from '../screens/main/ConfiguracionScreen';
import TiempoUsoScreen from '../screens/main/config/TiempoUsoScreen';
import { NotificacionesScreen } from '../screens/main/config/NotificacionesScreen';
import LimiteAlcanzadoScreen from '../screens/main/config/LimiteAlcanzadoScreen';
import CambiarContrasenaScreen from '../screens/main/config/CambiarContrasenaScreen';
import AgregarCuentaScreen from '../screens/main/config/AgregarCuentaScreen';

import MisMotosScreen from '../screens/main/MisMotosScreen';
import MotoFormScreen from '../screens/main/MotoFormScreen';
import CalendarioScreen from '../screens/main/CalendarioScreen';
import EventoFormScreen from '../screens/main/EventoFormScreen';

import EstadisticasScreen from '../screens/main/dashboard/EstadisticasScreen';
import InsigniasScreen from '../screens/main/dashboard/InsigniasScreen';

// ============================================================================
// ZONA DE IMPORTACIONES: JOSHUA
// ============================================================================
import ForoScreen from '../screens/menu_options/ForoScreen';
import ForoCrearPublicacion from '../screens/menu_options/foro_crear_publicacionScreen';











// ============================================================================
// ZONA DE IMPORTACIONES: DANIELA
// ============================================================================
import SimuladorEditorScreen from '../screens/menu_options/SimuladorEditorScreen';
import SimuladorLibreriaScreen from '../screens/menu_options/SimuladorLibreriaScreen';
import MantenimientoScreen from '../screens/menu_options/MantenimientoScreen';










// ============================================================================
// ZONA DE IMPORTACIONES: FERNANDO
// ============================================================================
import DiagnosticoScreen from '../screens/menu_options/DiagnosticoScreen';











// ============================================================================
// ZONA DE IMPORTACIONES: LEONARDO
// ============================================================================
import ResenasScreen from '../screens/menu_options/ResenasScreen';
import PreRideChecklistScreen from '../screens/menu_options/PreRideChecklistScreen';
import EmergencyServicesScreen from '../screens/menu_options/EmergencyServicesScreen';
import FuelRangeCalculatorScreen from '../screens/main/FuelRangeCalculatorScreen';
import DiarioRutasScreen from '../screens/main/DiarioRutasScreen';













const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function AnimatedTabIcon({
  name,
  color,
  focused,
}: {
  name: React.ComponentProps<typeof Ionicons>['name'];
  color: string;
  focused: boolean;
}) {
  const scale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!focused) return;

    Animated.sequence([
      Animated.spring(scale, {
        toValue: 1.2,
        useNativeDriver: Platform.OS !== 'web',
        speed: 30,
        bounciness: 8,
      }),
      Animated.spring(scale, {
        toValue: 1,
        useNativeDriver: Platform.OS !== 'web',
        speed: 20,
        bounciness: 4,
      }),
    ]).start();
  }, [focused, scale]);

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Ionicons name={name} size={24} color={color} />
    </Animated.View>
  );
}

function MainTabs() {
  const { theme } = useTheme();

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.primary,
        tabBarInactiveTintColor: theme.textSecondary,
        // PWA: en web la navegación va en la barra superior (WebShell).
        tabBarStyle:
          Platform.OS === 'web'
            ? { display: 'none' }
            : { backgroundColor: theme.card, borderTopColor: theme.border },
      }}
    >
      <Tab.Screen
        name="Inicio"
        component={InicioScreen}
        options={{
          tabBarIcon: ({ color, focused }) => (
            <AnimatedTabIcon name="home" color={color} focused={focused} />
          ),
        }}
      />
      <Tab.Screen
        name="Menu"
        component={MenuScreen}
        options={{
          tabBarIcon: ({ color, focused }) => (
            <AnimatedTabIcon name="menu" color={color} focused={focused} />
          ),
        }}
      />
      <Tab.Screen
        name="Perfil"
        component={PerfilScreen}
        options={{
          tabBarIcon: ({ color, focused }) => (
            <AnimatedTabIcon name="person" color={color} focused={focused} />
          ),
        }}
      />
    </Tab.Navigator>
  );
}

export default function RootNavigator({ isFirstLaunch, hasSession }: { isFirstLaunch: boolean; hasSession: boolean }) {
  const { isDarkMode, theme } = useTheme();
  
  const navigationTheme = {
    ...DefaultTheme,
    dark: isDarkMode,
    colors: {
      primary: theme.primary,
      background: theme.background,
      card: theme.card,
      text: theme.textPrimary,
      border: theme.border,
      notification: theme.primary,
    },
  };

  // PWA: sin sesión, la web abre la vista de invitado (rodadas, foro e IA) en lugar del login.
  const rutaInicial = isFirstLaunch
    ? 'Onboarding'
    : hasSession
      ? 'MainApp'
      : Platform.OS === 'web'
        ? 'Invitado'
        : 'Login';
  const [rutaActual, setRutaActual] = useState<string>(rutaInicial === 'MainApp' ? 'Inicio' : rutaInicial);
  const actualizarRuta = () => {
    const nombre = navigationRef.getCurrentRoute()?.name;
    if (nombre) setRutaActual(nombre);
  };

  const navegador = (
      <NavigationContainer ref={navigationRef} theme={navigationTheme} onReady={actualizarRuta} onStateChange={actualizarRuta}>
        <Stack.Navigator
          screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.background } }}
          initialRouteName={rutaInicial}
        >
          
          {/* ============================================================================ */}
          {/* ZONA DE PANTALLAS: CARO */}
          {/* ============================================================================ */}
          <Stack.Screen name="Onboarding" component={OnboardingScreen} />
          <Stack.Screen name="Login" component={LoginScreen} />
          <Stack.Screen name="Invitado" component={InvitadoScreen} />
          <Stack.Screen name="Register" component={RegisterScreen} />
          
          <Stack.Screen name="MainApp" component={MainTabs} />
          
          <Stack.Screen name="Ayuda" component={AyudaScreen} />
          <Stack.Screen name="Configuracion" component={ConfiguracionScreen} />
          <Stack.Screen name="TiempoUso" component={TiempoUsoScreen} />
          <Stack.Screen name="Notificaciones" component={NotificacionesScreen} />
          <Stack.Screen name="LimiteAlcanzado" component={LimiteAlcanzadoScreen} />
          <Stack.Screen name="CambiarContrasena" component={CambiarContrasenaScreen} />
          <Stack.Screen name="AgregarCuenta" component={AgregarCuentaScreen} />


          <Stack.Screen name="MisMotos" component={MisMotosScreen} />
          <Stack.Screen name="MotoForm" component={MotoFormScreen} />
          <Stack.Screen name="Calendario" component={CalendarioScreen} />
          <Stack.Screen name="EventoForm" component={EventoFormScreen} />

          <Stack.Screen name="Estadisticas" component={EstadisticasScreen} />
          <Stack.Screen name="Insignias" component={InsigniasScreen} />

          {/* ============================================================================ */}
          {/* ZONA DE PANTALLAS: JOSHUA       */}
          {/* ============================================================================ */}
          <Stack.Screen name="Foro" component={ForoScreen} />
          <Stack.Screen name="ForoCrearPublicacion" component={ForoCrearPublicacion} />











          {/* ============================================================================ */}
          {/* ZONA DE PANTALLAS: LEONARDO       */}
          {/* ============================================================================ */}
          <Stack.Screen name="Resenas" component={ResenasScreen} />












          {/* ============================================================================ */}
          {/* ZONA DE PANTALLAS: DANIELA       */}
          {/* ============================================================================ */}
          <Stack.Screen name="SimuladorEditor" component={SimuladorEditorScreen} />
          <Stack.Screen name="SimuladorLibreria" component={SimuladorLibreriaScreen} />
          <Stack.Screen name="Mantenimiento" component={MantenimientoScreen} />











          {/* ============================================================================ */}
          {/* ZONA DE PANTALLAS: FERNANDO       */}
          {/* ============================================================================ */}
          <Stack.Screen name="Diagnostico" component={DiagnosticoScreen} />
          <Stack.Screen name="PreRideChecklist" component={PreRideChecklistScreen} />
          <Stack.Screen name="EmergencyServices" component={EmergencyServicesScreen} />
          <Stack.Screen name="FuelRangeCalculator" component={FuelRangeCalculatorScreen} />
          <Stack.Screen name="DiarioRutas" component={DiarioRutasScreen} />














        </Stack.Navigator>
      </NavigationContainer>
  );

  return (
    <>
      <StatusBar style={isDarkMode ? 'light' : 'dark'} />
      {Platform.OS === 'web' ? <WebShell ruta={rutaActual}>{navegador}</WebShell> : navegador}
    </>
  );
}