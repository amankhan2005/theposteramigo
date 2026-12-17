import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// In development the API runs on port 5001 and is reached through this proxy,
// so the login cookie is first-party, as it is in production.
const api = process.env.API_PROXY || 'http://localhost:5001';

export default defineConfig({
  plugins: [react()],
  build: { target: 'es2020' },
  server: { port: 5173, proxy: { '/api': api, '/uploads': api, '/sitemap.xml': api } },
  preview: { port: 5173, proxy: { '/api': api, '/uploads': api, '/sitemap.xml': api } },
});
