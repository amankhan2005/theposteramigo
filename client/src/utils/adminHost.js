// The admin panel lives on its own subdomain (admin.theposteramigo.shop), where it is the whole site: "/" is the
// dashboard. On the shop, and in development on localhost, it is at /admin as before. admin.localhost:5173
// works like the live subdomain while developing.
const { hostname, protocol, port } = window.location;

export const ADMIN_HOST = hostname.startsWith('admin.');
/** Put in front of every admin path: "" on the admin subdomain, "/admin" on the shop. */
export const ADMIN = ADMIN_HOST ? '' : '/admin';
export const adminPath = (path = '') => `${ADMIN}/${path.replace(/^\//, '')}`.replace(/\/$/, '') || '/';

const local = hostname === 'localhost' || hostname.endsWith('.localhost') || /^[\d.]+$/.test(hostname);
const apex = hostname.replace(/^(admin|www)\./, '');
const at = (host) => `${protocol}//${host}${port ? `:${port}` : ''}`;

/** The shop, for "View shop" on the admin subdomain. */
export const SHOP_URL = ADMIN_HOST ? at(local ? apex : `www.${apex}`) : '';
/**
 * Where the admin panel is. On the live shop: the admin subdomain. On localhost and Vercel previews
 * (*.vercel.app has no admin subdomain): /admin on the same site.
 */
export const ADMIN_URL = ADMIN_HOST ? '' : local || hostname.endsWith('.vercel.app') ? '/admin' : at(`admin.${apex}`);
export const adminOnOwnHost = /^https?:/.test(ADMIN_URL);
