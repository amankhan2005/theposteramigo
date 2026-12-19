import Category from '../models/Category.js';
import Collection from '../models/Collection.js';
import Product from '../models/Product.js';
import Settings from '../models/Settings.js';
import { env } from '../config/env.js';
import { optionsOf } from '../utils/priceCart.js';
import { escapeHtml } from '../utils/misc.js';

const STATIC_PATHS = ['/', '/shop', '/new', '/polaroids', '/custom', '/build-your-wall', '/wall-collections', '/pocket-posters', '/faq', '/collab', '/about', '/track-order', '/contact',
  '/policies/shipping', '/policies/refunds', '/policies/privacy', '/policies/terms'];

export async function sitemap(_req, res) {
  const [products, categories, collections, { polaroidsEnabled }] = await Promise.all([
    Product.find({ isActive: true }).select('slug updatedAt type category categories').lean(),
    Category.find({ collectionId: { $ne: null } }).select('slug collectionId').lean(),
    Collection.find().select('slug').lean(),
    Settings.get(),
  ]);
  const used = new Set(products.flatMap((p) => [p.category, ...(p.categories || [])].map(String)));
  const stocked = categories.filter((c) => used.has(String(c._id)));
  const open = new Set(stocked.map((c) => String(c.collectionId)));
  const url = (path, lastmod) =>
    `<url><loc>${escapeHtml(env.siteUrl + path)}</loc>${lastmod ? `<lastmod>${lastmod.toISOString()}</lastmod>` : ''}</url>`;
  const urls = [
    ...STATIC_PATHS.filter((p) => polaroidsEnabled || p !== '/polaroids').map((p) => url(p)),
    ...(products.some((p) => p.type === 'split') ? [url('/split-posters')] : []),
    ...collections.filter((c) => open.has(String(c._id))).map((c) => url(`/collections/${c.slug}`)),
    ...stocked.map((c) => url(`/category/${c.slug}`)),
    ...products.map((p) => url(`/product/${p.slug}`, p.updatedAt)),
  ];
  res.type('application/xml').send(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('')}</urlset>`
  );
}

/**
 * WhatsApp, Instagram and Facebook do not run JavaScript, so they cannot see the tags React adds.
 * vercel.json sends those bots here to get a small HTML page with this poster's preview.
 */
export async function shareProduct(req, res) {
  const [product, settings] = await Promise.all([
    Product.findOne({ slug: String(req.params.slug), isActive: true }).lean(),
    Settings.get(),
  ]);
  if (!product) return res.status(404).type('html').send('<!doctype html><title>The Poster Amigo</title>');

  const url = `${env.siteUrl}/product/${product.slug}`;
  const title = `${product.title} | The Poster Amigo`;
  const lowest = Math.min(...optionsOf(product, settings).map((o) => o.price));
  const price = product.type === 'split'
    ? `Split poster, a set of 3 panels, from ₹${lowest}`
    : `Poster in A5, A4, A3 and 13 × 19 in, from ₹${lowest}`;
  const description = `${price}. Free delivery across India.`;
  let image = product.images[0]?.url || '/brand/og-image.jpg';
  if (image.startsWith('/')) image = env.siteUrl + image;
  else image = image.replace('/upload/', '/upload/f_jpg,q_auto,w_1200,h_630,c_pad,b_rgb:F5F5F5/');

  const og = { type: 'product', site_name: 'The Poster Amigo', title, description, url, image };
  res.type('html').send(`<!doctype html><html lang="en-IN"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(description)}"><link rel="canonical" href="${escapeHtml(url)}">
${Object.entries(og).map(([k, v]) => `<meta property="og:${k}" content="${escapeHtml(v)}">`).join('\n')}
<meta name="twitter:card" content="summary_large_image"></head>
<body><h1>${escapeHtml(product.title)}</h1><p>${escapeHtml(description)}</p><a href="${escapeHtml(url)}">View poster</a></body></html>`);
}
