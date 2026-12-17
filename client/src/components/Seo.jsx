import { Helmet } from 'react-helmet-async';
import { useLocation } from 'react-router-dom';

const SITE = (import.meta.env.VITE_SITE_URL || 'https://theposteramigo.shop').replace(/\/$/, '');

export default function Seo({ title, description, image, type = 'website', noindex = false, canonical, jsonLd }) {
  const { pathname } = useLocation();
  const fullTitle = title ? `${title} | The Poster Amigo` : 'The Poster Amigo | Posters, prints and more';
  const url = SITE + (canonical || pathname);
  const picture = image ? (image.startsWith('/') ? SITE + image : image) : `${SITE}/brand/og-image.jpg`;
  return (
    <Helmet>
      <title>{fullTitle}</title>
      {description && <meta name="description" content={description} />}
      <link rel="canonical" href={url} />
      <meta property="og:site_name" content="The Poster Amigo" />
      <meta property="og:type" content={type} />
      <meta property="og:title" content={fullTitle} />
      {description && <meta property="og:description" content={description} />}
      <meta property="og:image" content={picture} />
      <meta property="og:url" content={url} />
      <meta name="twitter:card" content="summary_large_image" />
      {noindex && <meta name="robots" content="noindex" />}
      {jsonLd && <script type="application/ld+json">{JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>}
    </Helmet>
  );
}
