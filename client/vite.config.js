// Configuración de Vite: plugin de React y proxy hacia el backend.
// Cualquier request del frontend a /api/... se redirige a Express (puerto 3001),
// así en desarrollo no hay problemas de CORS ni URLs hardcodeadas.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://localhost:3001',
    },
  },
});
