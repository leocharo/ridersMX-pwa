# RidersMX como PWA — publicación en Netlify

Esta carpeta es una copia de `ridersMX` con la capa PWA agregada. El proyecto original no se modificó.

## Qué se agregó

| Archivo | Para qué |
| --- | --- |
| `public/index.html` | Plantilla web: enlaza el manifiesto, registra el service worker, botón "Instalar RidersMX" y aviso "Sin conexión". |
| `public/manifest.json` | Manifiesto web (nombre, colores, `display: standalone`, iconos). |
| `public/sw.js` | Service worker: cachea el shell de la app para abrir sin conexión y abre la app al tocar una notificación. |
| `public/icons/*`, `public/favicon.ico` | Iconos 192/512, maskable y Apple, generados del logo (`assets/logo-ridersmx.webp`). |
| `public/_redirects`, `netlify.toml` | Configuración de Netlify (build, carpeta `dist`, rutas de la SPA, caché del service worker). |
| `src/services/notificationService.web.ts` | Notificaciones web con la Notification API (antes desactivadas en web). |
| `src/utils/hooks/useStreak.ts`, `useNotificationConfig.ts` | Permiten sincronizar recordatorios también en web. |
| `app.json` (sección `web`), `package.json` (scripts) | Metadatos web y scripts `build:web`, `serve:web`, `deploy:netlify`. |

## Probar en tu computadora

```powershell
npm run build:web
npm run serve:web
```

Abre http://localhost:4173 en Chrome → F12 → pestaña **Application** → Manifest y Service Workers.

## Publicar en Netlify (opción rápida, recomendada)

Las llaves de `.env` se incluyen al generar `dist`, así que no hay que configurarlas en Netlify.

1. `npm run build:web`
2. Entra a https://app.netlify.com/drop y arrastra la carpeta `dist`.
3. Netlify te da una URL `https://<nombre>.netlify.app` (puedes cambiar el nombre en Site settings).

O desde la terminal (pide iniciar sesión la primera vez):

```powershell
npm run deploy:netlify
```

## Si conectas un repositorio de GitHub a Netlify

El `.env` no se sube, así que agrega en Netlify → Site settings → Environment variables las mismas variables `EXPO_PUBLIC_*` de tu `.env`. El build y la carpeta ya están en `netlify.toml`.

## Después de publicar

- **Supabase** → Authentication → URL Configuration: agrega la URL de Netlify en Site URL / Redirect URLs (para correos de confirmación).
- **EmailJS**: si tienes restricción por dominio, agrega el dominio de Netlify.
- Notificaciones web: se muestran mientras la PWA está abierta (en primer o segundo plano). Con la app cerrada se necesitaría un servidor de Web Push.
