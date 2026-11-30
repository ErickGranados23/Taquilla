import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// En la computadora, las peticiones a /api se envían a la API local
export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': 'http://localhost:3000' } },
});
