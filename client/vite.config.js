import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

// In development the API runs on port 5001 and is reached through this proxy,
// so the login cookie is first-party, as it is in production.
const api = process.env.API_PROXY || 'http://localhost:5001';

/**
 * The live site must call an API on its own site (api.theposteramigo.shop for theposteramigo.shop), or browsers
 * throw the login cookie away and people are logged out after every page. So a production build refuses any other
 * address, such as *.onrender.com, and uses https://api.<site>/api instead. Set here, it reaches the app code and
 * the early request in index.html alike.
 */
function pinApiUrl(mode) {
  if (mode !== 'production') return;
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const site = new URL(env.VITE_SITE_URL || 'https://theposteramigo.shop').hostname.replace(/^www\./, '');
  const wanted = `https://api.${site}/api`;
  const given = (env.VITE_API_URL || '').replace(/\/$/, '');
  let host = '';
  try { host = given ? new URL(given).hostname : ''; } catch { /* not a full address */ }
  if (host === site || host.endsWith(`.${site}`)) return;
  console.warn(`\nVITE_API_URL is "${given || '(empty)'}", which is not on ${site}. Building with ${wanted} so login cookies work. Set VITE_API_URL=${wanted} in Vercel to silence this.\n`);
  process.env.VITE_API_URL = wanted;
}

export default defineConfig(({ mode }) => (pinApiUrl(mode), {
  plugins: [react()],
  build: { target: 'es2020' },
  server: { port: 5173, proxy: { '/api': api, '/uploads': api, '/sitemap.xml': api } },
  preview: { port: 5173, proxy: { '/api': api, '/uploads': api, '/sitemap.xml': api } },
}));
