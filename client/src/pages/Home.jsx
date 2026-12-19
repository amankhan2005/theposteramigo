import { Fragment, lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ImagePlus, PackageCheck, ShoppingBag } from 'lucide-react';
import AestheticStrip from '../components/AestheticStrip';
import CollabStrip from '../components/CollabStrip';
import CollectionTile from '../components/CollectionTile';
import GalleryWall from '../components/GalleryWall';
import Hero from '../components/Hero';
import { SectionHead } from '../components/Heading';
import HomeFaq from '../components/HomeFaq';
import { Reveal } from '../components/Motion';
import PosterRow from '../components/PosterRow';
import ProductCard from '../components/ProductCard';
import HomePolaroids from '../components/polaroids/HomePolaroids';
import ProductGrid from '../components/ProductGrid';
import Reels from '../components/Reels';
import { ReviewCard } from '../components/Reviews';
import Seo from '../components/Seo';
import { ErrorState } from '../components/States';
import { useStore } from '../context/StoreContext';
import { useFetch } from '../hooks/useFetch';
import { rupees } from '../utils/format';
import { imageUrl } from '../utils/image';
import { VIBES } from '../utils/shop';
import { priceFrom } from '../utils/sizes';

// Further down the page, so it loads after the first screen
const HomePhotoTool = lazy(() => import('../components/custom/HomePhotoTool'));
const WallBuilder = lazy(() => import('../components/builder/WallBuilder'));

/** Renders its children only once the place is about a screen away, so the code and pictures load when needed. */
function WhenNear({ min, children }) {
  const ref = useRef(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const watch = new IntersectionObserver(([entry]) => entry.isIntersecting && setNear(true), { rootMargin: '900px 0px' });
    watch.observe(ref.current);
    return () => watch.disconnect();
  }, []);
  return <div ref={ref} style={near ? undefined : { minHeight: min }}>{near && <Suspense fallback={<div style={{ minHeight: min }} />}>{children}</Suspense>}</div>;
}

/** The order while the page loads, and when the server cannot be reached. Admin > Home layout decides the rest. */
const USUAL = ['hero', 'aestheticStrip', 'newPosters'];

export default function Home() {
  const { settings, hasSplits } = useStore();
  const { data, ...home } = useFetch('/home');
  const sections = {
    hero: () => <Hero />,
    aestheticStrip: () => <AestheticStrip data={data ? data.aesthetic : undefined} />,
    newPosters: () => <NewPosters products={data?.newest} {...home} />,
    pocketPosters: () => <PocketPosters products={data?.pocket} />,
    reels: () => <Reels />,
    polaroids: () => settings.polaroidsEnabled && <HomePolaroids samples={data?.samples} />,
    spotlight: () => data?.spotlight && <GalleryWall spotlight={data.spotlight} />,
    featured: () => <Rows rows={data?.rows} />,
    collections: () => <Collections />,
    customPhoto: () => <CustomPrint />,
    bestSellers: () => <BestSellers />,
    buildWall: () => <BuildWall />,
    offers: () => <Offers />,
    reviews: () => <Reviews />,
    faq: () => <HomeFaq />,
    collab: () => <CollabStrip />,
    marquee: () => <Marquee />,
    vibes: () => <Vibes />,
    splits: () => hasSplits && <SplitPosters />,
    howItWorks: () => <HowItWorks />,
  };
  return (
    <>
      <Seo description={`Posters from ${rupees(priceFrom(settings.prices, settings))} in five sizes: DC, Marvel, anime, football, music and your own photos. Free delivery across India.`} />
      {(data?.sections || USUAL).map((key) => <Fragment key={key}>{sections[key]?.()}</Fragment>)}
    </>
  );
}

/** Tiles in rows that always end straight: 7 becomes 3 + 4, 5 becomes 2 + 3. */
const SPANS = { 1: [12], 2: [6, 6], 3: [4, 4, 4], 4: [3, 3, 3, 3], 5: [6, 6, 4, 4, 4], 6: [4, 4, 4, 4, 4, 4], 7: [4, 4, 4, 3, 3, 3, 3], 8: [3, 3, 3, 3, 3, 3, 3, 3] };
const SPAN = { 12: 'lg:col-span-12', 6: 'lg:col-span-6', 4: 'lg:col-span-4', 3: 'lg:col-span-3' };

function Collections() {
  const { collections, shopReady } = useStore();
  if (shopReady && !collections.length) return null;
  const spans = SPANS[collections.length] || [];
  return (
    <section className="wrap section">
      <SectionHead eyebrow="Find your fandom" title="Shop by collection" to="/shop" linkText="All posters" />
      <ul className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-12 lg:gap-6">
        {!shopReady && Array.from({ length: 6 }, (_, i) => <li key={i} className="skeleton h-56 !rounded-xl sm:h-80 lg:col-span-4" />)}
        {collections.map((c, i) => (
          <Reveal as="li" order={i % 4} key={c.slug} className={`${SPAN[spans[i]] || 'lg:col-span-3'} ${collections.length % 2 && i === 0 ? 'max-lg:col-span-2' : ''}`}><CollectionTile collection={c} /></Reveal>
        ))}
      </ul>
    </section>
  );
}

/**
 * One section per collection or category chosen in Admin > Home layout, in that order: a heading, View all and a row.
 * The server leaves out rows without live posters.
 */
const EYEBROWS = { dc: 'Gotham and beyond', marvel: 'Heroes assemble', anime: 'Straight from the manga', football: 'Matchday walls', music: 'On repeat', 'gym-motivation': 'No days off', cars: 'Built for speed' };

function Rows({ rows }) {
  if (!rows?.length) return null;
  return rows.map((r) => (
    <div key={r.to} className="wrap py-8 md:py-10 lg:py-12">
      <PosterRow light eyebrow={EYEBROWS[r.to.split('/').pop()] || 'Shop the category'} title={r.name} to={r.to} products={r.products} />
    </div>
  ));
}

function Vibes() {
  return (
    <section className="wrap section">
      <SectionHead eyebrow="Pick a mood" title="Shop by vibe" text="Pick a mood. We look at the colours of every poster." />
      <ul className="no-scrollbar -mx-4 flex gap-3 scroll-row px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {VIBES.map(([value, name], i) => (
          <Reveal as="li" order={i} key={value} className="shrink-0 lg:flex-1">
            <Link to={`/shop?vibe=${value}`} className="pressable group flex items-center justify-between gap-5 rounded-full border border-ink bg-white px-6 py-4 hover:bg-brand">
              <span className="display whitespace-nowrap text-xl lg:text-2xl">{name}</span> <ArrowRight size={20} className="nudge" aria-hidden="true" />
            </Link>
          </Reveal>
        ))}
      </ul>
    </section>
  );
}

function NewPosters({ products, error, reload }) {
  if (products && !products.length) return null;
  return (
    <div className="wrap section">
      {error ? <ErrorState error={error} onRetry={reload} /> : <PosterRow light fresh eyebrow="Fresh drops" title="New posters" to="/new" linkText="View all new" products={products} />}
    </div>
  );
}

/** Every poster also comes small. Shown only while Pocket is on in Admin > Settings (the server sends none otherwise). */
function PocketPosters({ products }) {
  const { settings } = useStore();
  if (!settings.pocket?.active || (products && !products.length)) return null;
  return (
    <div className="wrap section">
      <PosterRow light compact startSize="pocket" eyebrow="Small and mighty" title={`${settings.pocket.name || 'Pocket posters'} · ${rupees(settings.prices.pocket)}`} text="A6, 10.5 × 14.8 cm. For desks, mirrors, lockers and notebooks." to="/pocket-posters" products={products} />
    </div>
  );
}

/** The whole wall builder, on the home page. Its code loads only when it is about to come into view. */
function BuildWall() {
  return (
    <section id="build-your-wall" className="wrap section scroll-mt-20">
      <WhenNear min="44rem"><WallBuilder /></WhenNear>
    </section>
  );
}

function Marquee() {
  const { collections } = useStore();
  const strip = [...collections.map((c) => c.name), 'Custom Prints'];
  // Two identical halves: when the first has scrolled away, the second is exactly where it began
  const half = strip.length > 4 ? [...strip, ...strip] : [...strip, ...strip, ...strip, ...strip];
  return (
    <div className="marquee-strip overflow-hidden bg-brand py-4 text-ink lg:py-5">
      <p className="sr-only">{strip.join(', ')}</p>
      <div className="marquee" aria-hidden="true">
        {[...half, ...half].map((text, i) => (
          <span key={i} className="display flex items-center whitespace-nowrap text-xl uppercase lg:text-2xl">{text}<span className="mx-6 h-1.5 w-1.5 rounded-full bg-ink lg:mx-8" /></span>
        ))}
      </div>
    </div>
  );
}

function BestSellers() {
  const { data, loading, error, reload } = useFetch('/products?sort=featured&limit=8&type=a4&bestSeller=true');
  if (data && !data.products.length) return null;
  return (
    <section className="wrap section">
      <SectionHead eyebrow="Most picked" title="Best sellers" text="A few favourites from every category." to="/shop" />
      {error ? <ErrorState error={error} onRetry={reload} /> : <ProductGrid even products={data?.products} loading={loading} />}
    </section>
  );
}

/** Split posters: wide cards with the three panels side by side, one a row on phones, three on computers. */
function SplitPosters() {
  const { settings } = useStore();
  const { data, loading, error, reload } = useFetch('/products?sort=featured&limit=6&type=split');
  if (data && !data.products.length) return null;
  return (
    <section className="wrap section" aria-labelledby="split-posters-title">
      <SectionHead eyebrow="3-panel sets" title={<span id="split-posters-title">Split posters</span>} text={`One wide design across three panels. From ${rupees(settings.prices.split)} a set.`} to="/split-posters" />
      {error ? <ErrorState error={error} onRetry={reload} /> : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          {(data?.products || Array.from({ length: 3 }, () => null)).map((p, i) => (
            <li key={p?._id || i}>{p ? <ProductCard product={p} wide /> : <div className="aspect-[16/11] animate-pulse rounded-xl bg-line" />}</li>
          ))}
        </ul>
      )}
    </section>
  );
}

function CustomPrint() {
  return (
    <section className="on-dark bg-ink text-white">
      <div className="wrap section">
        <Suspense fallback={<div className="min-h-[36rem]" />}><HomePhotoTool /></Suspense>
      </div>
    </section>
  );
}

const STEPS = [
  [ImagePlus, 'Choose a design', 'Pick from the shop or upload your own.'],
  [ShoppingBag, 'Add to cart', 'Offers are applied for you.'],
  [PackageCheck, 'Delivered free', 'Pay online or with Cash on Delivery.'],
];
function HowItWorks() {
  return (
    <section className="wrap section">
      <SectionHead eyebrow="Easy as that" title="How it works" />
      <ol className="grid grid-cols-3 gap-4 sm:gap-8">
        {STEPS.map(([Icon, title, text], i) => (
          <Reveal as="li" order={i} key={title}>
            <Icon size={24} aria-hidden="true" />
            <h3 className="mt-4 text-[.95rem] leading-snug sm:text-lg">{title}</h3>
            <p className="mt-1 text-sm text-ink-soft sm:text-base">{text}</p>
          </Reveal>
        ))}
      </ol>
    </section>
  );
}

function Offers() {
  const { settings } = useStore();
  const offers = settings.offers.filter((o) => o.kind === 'single');
  if (!offers.length) return null;
  return (
    <section className="wrap section">
      <SectionHead eyebrow="Mix and match" title="Buy more, get more" text="Mix any posters. The best offer is applied in your cart, and the lowest-priced ones are free." />
      <ul className="grid gap-4 sm:grid-cols-3 lg:gap-6">
        {offers.map((o, i) => (
          <Reveal as="li" order={i} key={o.label} className="card flex items-baseline justify-between gap-3 p-5 sm:block sm:p-6 lg:p-8">
            <p className="text-lg font-medium">Buy {o.buy}</p>
            <p className="lg:mt-2"><span className="display inline-block bg-brand px-2.5 pb-1.5 pt-1 text-[1.6rem] lg:text-3xl">Get {o.free} free</span></p>
          </Reveal>
        ))}
      </ul>
    </section>
  );
}

/** Real customers: featured reviews and customer walls. Hidden until at least 3 reviews are approved. */
function Reviews() {
  const { data } = useFetch('/reviews/home');
  const reviews = data?.featured || [];
  const walls = data?.walls || [];
  if (!data || data.count < 3 || !reviews.length) return null;
  return (
    <section className="bg-surface">
      <div className="wrap section">
        <SectionHead eyebrow="Real customers" title="On your walls" text="What buyers say, and how it looks at home." />
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          {reviews.map((r, i) => <Reveal as="li" order={i % 3} key={r._id}><ReviewCard review={r} showProduct /></Reveal>)}
        </ul>
        {walls.length > 0 && (
          <>
            <h3 className="mt-10 text-xl">Customer walls</h3>
            <ul className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4 lg:gap-6">
              {walls.map((r) => (
                <li key={r._id}>
                  <figure>
                    <img src={imageUrl(r.photos[0].url, 480)} alt={`Wall of ${r.name}${r.product ? ` with ${r.product.title}` : ''}`} loading="lazy" className="aspect-square w-full rounded-[10px] object-cover" />
                    <figcaption className="mt-1.5 text-sm text-ink-soft">{r.name}{r.product && <> · <Link className="underline hover:text-ink" to={`/product/${r.product.slug}`}>{r.product.title}</Link></>}</figcaption>
                  </figure>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}
