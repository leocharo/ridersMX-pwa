# RidersMX — Aplicación web progresiva (PWA)

## 🔗 Aplicación publicada

**https://ridersmx.netlify.app**

Se puede instalar desde el navegador con el botón **"Instalar RidersMX"** o con el ícono de instalar de la barra de direcciones (Chrome o Edge).

---

## Índice

1. [Caso de estudio](#1-caso-de-estudio)
2. [Tecnologías y arquitectura](#2-tecnologías-y-arquitectura)
3. [Vistas generadas del lado del cliente y del servidor](#3-vistas-generadas-del-lado-del-cliente-y-del-servidor)
4. [Datos locales, remotos y offline](#4-datos-locales-remotos-y-offline)
5. [Notificaciones](#5-notificaciones)
6. [Uso de elementos físicos del dispositivo](#6-uso-de-elementos-físicos-del-dispositivo)
7. [Características de PWA](#7-características-de-pwa)
8. [Cómo ejecutar el proyecto](#8-cómo-ejecutar-el-proyecto)
9. [Estructura del proyecto](#9-estructura-del-proyecto)

---

## 1. Caso de estudio

### Problema

Las personas que andan en motocicleta usan muchas herramientas por separado:
- grupos de chat para organizar rodadas;
- notas para el mantenimiento;
- marketplaces para comprar y vender;
- búsquedas en internet para diagnosticar fallas.

La información queda dispersa y no hay recordatorios ni un espacio de comunidad propio.

### Solución

**RidersMX** es una aplicación web progresiva que reúne en un solo lugar:

| Módulo | Qué permite |
|---|---|
| Garaje | Registrar motocicletas, seguros y mantenimientos |
| Rodadas y agenda | Ver rodadas, confirmar asistencia y recibir un recordatorio un día antes |
| Foro de riders | Publicar, buscar y filtrar; en Compra/Venta, ofertar y contactar al vendedor |
| Reseñas | Calificar lugares y rutas con fotos tomadas con la cámara |
| Diagnóstico con IA | Chat con inteligencia artificial para orientar sobre fallas |
| Seguridad vial | Checklist pre-rodada, auxilio en carretera, calculadora de autonomía y diario de rutas |
| Vista de invitado | Conocer rodadas, foro e IA sin crear una cuenta |

### Usuarios

Motociclistas y clubes de México. La mayoría consulta desde el celular, a veces en carretera y con mala señal. Por eso se eligió una PWA:
- se instala sin pasar por una tienda de aplicaciones;
- funciona sin conexión;
- se actualiza sola.

---

## 2. Tecnologías y arquitectura

| Tecnología | Uso |
|---|---|
| Expo SDK 56 + React Native Web | Interfaz que se renderiza en el navegador |
| TypeScript | Tipado del código |
| React Navigation | Navegación entre vistas (rutas de la SPA) |
| Supabase (PostgreSQL, Auth, Realtime, Storage) | Base de datos remota, cuentas, tiempo real e imágenes |
| Flask + Google Gemini (en Vercel) | Servidor que genera las respuestas del diagnóstico con IA |
| Service Worker + Web App Manifest | Instalación, caché y funcionamiento sin conexión |
| Notification API | Notificaciones del sistema operativo |
| AsyncStorage / localStorage / sessionStorage | Datos guardados en el dispositivo |
| Netlify | Hosting con HTTPS |

```
 Navegador / PWA instalada
 ┌───────────────────────────────────────────────┐
 │ Portada HTML (servidor) → App React (cliente) │
 │ Service Worker ── Caché (ridersmx-v11)        │
 │ localStorage / AsyncStorage                   │
 └──────────────┬────────────────────────────────┘
                │ HTTPS
   ┌────────────┼──────────────────┬───────────────────────┐
   ▼            ▼                  ▼                       ▼
 Netlify      Supabase           Servidor IA (Vercel)    WhatsApp / Teléfono
 (HTML, JS,   (BD, Auth,         Flask + Gemini          / Google Maps
  manifest,    Realtime,
  sw.js)       triggers)
```

---

## 3. Vistas generadas del lado del cliente y del servidor

### 3.1 Del lado del servidor

Contenido que llega **ya armado desde un servidor**, sin que el navegador tenga que construirlo con JavaScript.

| Vista / contenido | Dónde se genera | Archivo |
|---|---|---|
| **Portada (landing page)**: hero, funciones, pasos, llamado a la acción y pie | HTML completo que entrega el servidor de Netlify. Se genera al compilar (`npx expo export -p web`) y llega listo en la respuesta HTTP. | [`public/index.html`](public/index.html) (bloque `#landing`) |
| **Respuestas del diagnóstico con IA** | El servidor Flask en Vercel recibe la pregunta, llama a Gemini y regresa el texto que se muestra en el chat | [`src/services/geminiapi.py`](src/services/geminiapi.py) (`/api/chat`), [`src/services/geminiapiurl.ts`](src/services/geminiapiurl.ts) |
| **Notificaciones de ofertas** | Un *trigger* de PostgreSQL en Supabase arma el título y el mensaje cuando alguien oferta | [`supabase/migrations/20261130000000_foro_pujas_y_notificaciones.sql`](supabase/migrations/20261130000000_foro_pujas_y_notificaciones.sql) (`notificar_nueva_puja`) |
| **Perfiles públicos de autores** | Función RPC del servidor que solo devuelve los datos públicos | misma migración (`perfiles_publicos`) |
| **Rutas de la SPA** | Netlify responde cualquier ruta (`/foro`, `/perfil`…) con `index.html` | [`netlify.toml`](netlify.toml), [`public/_redirects`](public/_redirects) |

**Cómo comprobarlo:** abre https://ridersmx.netlify.app → clic derecho → **Ver código fuente**. La portada aparece completa en el HTML que mandó el servidor. Si desactivas JavaScript, la portada se sigue leyendo.

### 3.2 Del lado del cliente

Después de la portada, la aplicación es una **SPA** (aplicación de una sola página): el navegador descarga el paquete de JavaScript y React genera las vistas en el cliente. Al cambiar de sección no se recarga la página.

| Vista | Archivo |
|---|---|
| Estructura web: barra con menús, migas de pan y pie | [`src/navigation/WebShell.tsx`](src/navigation/WebShell.tsx) |
| Rutas de todas las pantallas | [`src/navigation/RootNavigator.tsx`](src/navigation/RootNavigator.tsx) |
| Inicio con rodadas | [`src/screens/main/InicioScreen.tsx`](src/screens/main/InicioScreen.tsx), [`src/components/RodadasEjemplo.tsx`](src/components/RodadasEjemplo.tsx) |
| Vista de invitado | [`src/screens/main/InvitadoScreen.tsx`](src/screens/main/InvitadoScreen.tsx) |
| Foro y detalle de publicación | [`src/screens/menu_options/ForoScreen.tsx`](src/screens/menu_options/ForoScreen.tsx), [`src/components/PublicacionDetalle.tsx`](src/components/PublicacionDetalle.tsx) |
| Seguridad vial | [`PreRideChecklistScreen.tsx`](src/screens/menu_options/PreRideChecklistScreen.tsx), [`EmergencyServicesScreen.tsx`](src/screens/menu_options/EmergencyServicesScreen.tsx), [`FuelRangeCalculatorScreen.tsx`](src/screens/main/FuelRangeCalculatorScreen.tsx), [`DiarioRutasScreen.tsx`](src/screens/main/DiarioRutasScreen.tsx) |
| Avisos flotantes y diálogos | [`src/utils/webAlert.ts`](src/utils/webAlert.ts) |

**Cómo comprobarlo:** F12 → pestaña **Network**. Al navegar entre secciones no se pide un HTML nuevo, solo datos (JSON) a Supabase.

---

## 4. Datos locales, remotos y offline

### 4.1 Datos remotos (Supabase)

| Datos | Tabla |
|---|---|
| Cuentas e inicio de sesión | Supabase Auth |
| Perfiles | `perfiles` |
| Motocicletas, seguros y mantenimientos | `motocicletas`, `motos_catalogo`, `mantenimientos` |
| Agenda de eventos y bitácoras de rodadas | `eventos`, `bitacoras_rodadas` |
| Publicaciones del foro | `foro_publicaciones` |
| Ofertas en Compra/Venta | `foro_pujas` |
| Notificaciones | `notificaciones` |
| Asistencia a rodadas (compartida entre cuentas) | `rodadas_asistencias` |
| Diario de rutas | `diario_rutas` |
| Reseñas y fotos | `resenas` + Supabase Storage (bucket `avatars` para fotos de perfil) |
| Rachas, tiempo de uso, ayuda | `rachas_usuario`, `tiempo_uso`, `faqs`, `support_tickets` |

- **Conexión:** [`src/services/supabase.ts`](src/services/supabase.ts).
- **Seguridad:** las tablas usan RLS (reglas por usuario); las migraciones están en [`supabase/migrations/`](supabase/migrations).
- **Tiempo real:** [`useNotificacionesWeb.ts`](src/utils/hooks/useNotificacionesWeb.ts) se suscribe a la tabla `notificaciones` con Supabase Realtime y consulta cada 30 segundos como respaldo.

### 4.2 Datos locales (en el dispositivo)

| Dato | Almacenamiento | Archivo |
|---|---|---|
| Sesión iniciada (se mantiene al cerrar el navegador) | AsyncStorage → localStorage | [`src/services/supabase.ts`](src/services/supabase.ts) (`persistSession: true`) |
| Cuentas guardadas (multicuenta) | localStorage | [`src/services/MultiAccountService.ts`](src/services/MultiAccountService.ts) |
| Recordatorios de rodadas programados | localStorage `rmx-recordatorios` | [`src/utils/webNotificar.ts`](src/utils/webNotificar.ts) |
| Progreso del checklist pre-rodada | `@ridersmx/pre_ride_checklist_v1` | [`src/services/preRideChecklistService.ts`](src/services/preRideChecklistService.ts) |
| Perfiles de consumo de gasolina | `@ridersmx/fuel_profiles_v1/{usuario}` | [`src/services/fuelRangeService.ts`](src/services/fuelRangeService.ts) |
| Contactos de emergencia personalizados | AsyncStorage | [`EmergencyServicesScreen.tsx`](src/screens/menu_options/EmergencyServicesScreen.tsx) |
| Moto principal seleccionada | `@moto_principal_{usuario}` | [`src/services/motorcycleSelectionService.ts`](src/services/motorcycleSelectionService.ts) |
| Rachas, límites y tiempo de uso | AsyncStorage | `streakService.ts`, `limitsService.ts`, `useAppTimeTracker.ts` |
| Ya se vio la portada en esta pestaña | sessionStorage `ridersmx-entro` | [`public/index.html`](public/index.html) |

**Cómo comprobarlo:** F12 → **Application** → **Local Storage** → `https://ridersmx.netlify.app`.

### 4.3 Datos offline (sin conexión)

| Mecanismo | Archivo |
|---|---|
| **Service Worker**: guarda en caché el shell (HTML, manifiesto, íconos) y los archivos JS, CSS e imágenes que se van usando | [`public/sw.js`](public/sw.js) |
| Navegación sin red: responde con el `index.html` guardado | `public/sw.js` (evento `fetch`, modo `navigate`) |
| Archivos estáticos: primero caché, luego red | `public/sw.js` |
| Aviso "Sin conexión" al perder la red (eventos `online` / `offline`) | [`public/index.html`](public/index.html) (`#pwa-offline`) |
| La calculadora de autonomía sigue funcionando con las motos y perfiles guardados | [`FuelRangeCalculatorScreen.tsx`](src/screens/main/FuelRangeCalculatorScreen.tsx) |
| Checklist, contactos de emergencia y recordatorios funcionan sin red porque son locales | ver tabla 4.2 |
| Versión de caché (`ridersmx-v11`): al publicar una versión nueva se borran las cachés viejas | `public/sw.js` (evento `activate`) |

**Cómo comprobarlo:**
1. F12 → **Application** → **Service Workers**: `sw.js` aparece como *activated and running*.
2. En **Cache Storage** aparece la caché `ridersmx-v11`.
3. En **Network** marca **Offline** y recarga: la página abre y sale el aviso "Sin conexión".

---

## 5. Notificaciones

| Tipo | Cuándo aparece | Archivo |
|---|---|---|
| **Notificación del sistema operativo** (Notification API + `registration.showNotification`) | Recordatorio de rodada, nueva oferta en tu publicación, prueba de recordatorio | [`src/utils/webNotificar.ts`](src/utils/webNotificar.ts), [`src/services/notificationService.web.ts`](src/services/notificationService.web.ts) |
| **Solicitud de permiso** | Al confirmar asistencia o activar notificaciones | `pedirPermisoNotificaciones()` en `webNotificar.ts` |
| **Recordatorio un día antes de la rodada** | Se guarda en localStorage y se vuelve a programar al abrir la página | `programarRecordatorio()` / `rearmarRecordatorios()` |
| **Clic en la notificación** | Enfoca la página abierta o la abre | [`public/sw.js`](public/sw.js) (evento `notificationclick`) |
| **Campana con contador** | Las notificaciones de la base de datos llegan en tiempo real | [`WebShell.tsx`](src/navigation/WebShell.tsx), [`useNotificacionesWeb.ts`](src/utils/hooks/useNotificacionesWeb.ts) |
| **Notificación generada en el servidor** | Al ofertar, el trigger `notificar_nueva_puja` crea la notificación para el vendedor | [`20261130000000_foro_pujas_y_notificaciones.sql`](supabase/migrations/20261130000000_foro_pujas_y_notificaciones.sql) |
| **Avisos flotantes** (éxito, error, advertencia), p. ej. "Correo o contraseña incorrectos" | En toda la página | [`src/utils/webAlert.ts`](src/utils/webAlert.ts) |

**Cómo comprobarlo:**
1. Inicia sesión → Inicio → abre una rodada → **Confirmar asistencia** → permite las notificaciones.
2. Presiona **Probar recordatorio ahora**: a los 5 segundos llega la notificación del sistema.
3. Con otra cuenta, oferta en una publicación de Compra/Venta: al dueño le llega la notificación en la campana.

---

## 6. Uso de elementos físicos del dispositivo

| Elemento físico | Uso en RidersMX | Archivo |
|---|---|---|
| **Cámara** | Tomar fotos para las reseñas. Se pide permiso con `requestCameraPermissionsAsync()`. En el celular abre la cámara; en computadora, el selector de archivos. | [`ResenasScreen.tsx`](src/screens/menu_options/ResenasScreen.tsx), [`diseñostore.ts`](src/screens/menu_options/diseñostore.ts) (`launchCameraAsync`) |
| **Galería / almacenamiento de archivos** | Foto de perfil, fotos de reseñas e imagen del simulador | [`PerfilScreen.tsx`](src/screens/main/PerfilScreen.tsx), [`PostRideReviewModal.tsx`](src/components/PostRideReviewModal.tsx) (`launchImageLibraryAsync`) |
| **Teléfono (marcador)** | Llamar a auxilio en carretera (911, Ángeles Verdes 078, CAPUFE 074) y al comprador de una oferta | [`EmergencyServicesScreen.tsx`](src/screens/menu_options/EmergencyServicesScreen.tsx), [`PublicacionDetalle.tsx`](src/components/PublicacionDetalle.tsx) (`tel:`) |
| **Notificaciones del sistema** | Avisos del sistema operativo aunque la pestaña no esté visible | [`src/utils/webNotificar.ts`](src/utils/webNotificar.ts) |
| **Pantalla e instalación** | Diseño adaptable (menú ☰ en celular); se instala en la pantalla de inicio y abre en ventana propia | [`WebShell.tsx`](src/navigation/WebShell.tsx), [`public/manifest.json`](public/manifest.json), `public/index.html` (`beforeinstallprompt`) |
| **Sensor de conexión de red** | Detecta si el dispositivo perdió internet y muestra el aviso | `public/index.html` (`navigator.onLine`) |
| **Apps del dispositivo** | Abre WhatsApp para contactar al comprador y Google Maps desde el diario de rutas | [`PublicacionDetalle.tsx`](src/components/PublicacionDetalle.tsx), [`DiarioRutasScreen.tsx`](src/screens/main/DiarioRutasScreen.tsx) |

**Cómo comprobarlo (en celular):** Reseñas → agregar foto → **Tomar foto**. El navegador pide permiso de cámara y la abre.

---

## 7. Características de PWA

| Característica | Evidencia |
|---|---|
| Instalable | [`public/manifest.json`](public/manifest.json) + botón "Instalar RidersMX" (`beforeinstallprompt`) |
| Como app nativa | `display: standalone`, íconos 192/512 y *maskable* |
| Segura | HTTPS en Netlify |
| Sin conexión | [`public/sw.js`](public/sw.js) |
| Siempre actualizada | Versión de caché + `skipWaiting()` + `clients.claim()`; `sw.js` sin caché en [`netlify.toml`](netlify.toml) |
| Adaptable | `WebShell.tsx` cambia a menú ☰ en pantallas chicas |
| Enlazable | Cada sección tiene su ruta; Netlify redirige todo a `index.html` |

---

## 8. Cómo ejecutar el proyecto

Requisitos: Node.js 22 y un archivo `.env` con `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_ANON_KEY` (ver [`.env.example`](.env.example)).

```bash
npm install
npx expo export -p web     # genera la carpeta dist
npm run serve:web          # sirve dist en http://localhost:4173
```

**Publicar en Netlify:** arrastrar la carpeta `dist` en **Deploys**, o conectar el repositorio (`netlify.toml` ya define el comando de compilación y la carpeta `dist`).

---

## 9. Estructura del proyecto

```
public/               index.html (portada), manifest.json, sw.js, íconos, _redirects
src/navigation/       WebShell (diseño web), RootNavigator (rutas)
src/screens/          vistas: auth, main, menu_options
src/components/       rodadas, detalle de publicación, tarjetas
src/services/         Supabase, IA, notificaciones, servicios locales
src/utils/            avisos flotantes, notificaciones web, hooks
supabase/migrations/  tablas, políticas RLS, triggers y funciones
netlify.toml          compilación, encabezados y redirecciones
```
