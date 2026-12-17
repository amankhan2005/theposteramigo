// WhatsApp, Instagram and other link-preview bots do not run JavaScript, so they get the
// API's share page (right title, price and picture). Everyone else gets the normal shop page.
export default async (req: Request) => {
  const bots = /facebookexternalhit|Facebot|WhatsApp|Instagram-Bot|Twitterbot|TelegramBot|LinkedInBot|Slackbot|Discordbot|Pinterestbot/;
  if (!bots.test(req.headers.get('user-agent') || '')) return;

  const slug = new URL(req.url).pathname.replace(/^\/product\//, '').replace(/\/$/, '');
  if (!slug || slug.includes('/')) return;

  try {
    const res = await fetch(`https://api.theposteramigo.shop/share/product/${slug}`, {
      headers: { 'user-agent': req.headers.get('user-agent') || '' },
    });
    if (res.ok) return res;
  } catch {
    // API unreachable: fall through to the normal page
  }
};

export const config = { path: '/product/*' };
