// Configuración de Vite: plugin de React, proxy hacia el backend y capa PWA.
// Cualquier request del frontend a /api/... se redirige a Express (puerto 3001),
// así en desarrollo no hay problemas de CORS ni URLs hardcodeadas.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/*.png', 'manifest.json'],
      // El manifest vive como archivo estático en public/manifest.json,
      // linkeado a mano desde index.html.
      manifest: false,
      workbox: {
        // Sin esto, el fallback SPA del service worker intercepta CUALQUIER
        // request de navegación (incluido el src de un <iframe>, que el
        // browser trata como navegación) y devuelve index.html en vez de
        // dejarlo pasar — rompía la vista previa de PDF, que mostraba el
        // CRM en vez del archivo.
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [
          {
            // Workbox compara las regex contra la URL completa (con host),
            // por eso se usa un matcher por pathname en vez de /^\/api\//.
            // Se excluye /api/events: es un stream SSE de larga duración, no
            // una respuesta cacheable.
            urlPattern: ({ url }) => url.pathname.startsWith('/api/') && url.pathname !== '/api/events',
            handler: 'NetworkFirst',
            options: { cacheName: 'api-cache', networkTimeoutSeconds: 5 },
          },
          {
            // Tipografías de Google: cache-first para que funcionen offline.
            urlPattern: ({ url }) =>
              url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com',
            handler: 'CacheFirst',
            options: { cacheName: 'google-fonts' },
          },
        ],
      },
    }),
  ],
  server: {
    proxy: {
      '/api': 'http://localhost:3001',
    },
  },
});
