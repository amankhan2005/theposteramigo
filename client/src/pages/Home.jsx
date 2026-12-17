import { lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ImagePlus, PackageCheck, ShoppingBag } from 'lucide-react';
import Accordion from '../components/Accordion';
import BuildYourWall from '../components/BuildYourWall';
import CollectionTile from '../components/CollectionTile';
import GalleryWall from '../components/GalleryWall';
import Hero from '../components/Hero';
import { Reveal } from '../components/Motion';
import PosterRow from '../components/PosterRow';
import ProductGrid from '../components/ProductGrid';
import { ReviewCard } from '../components/Reviews';
import Seo from '../components/Seo';
import { ErrorState } from '../components/States';
import { useStore } from '../context/StoreContext';
import { useFetch } from '../hooks/useFetch';
import { rupees } from '../utils/format';
import { imageUrl } from '../utils/image';
import { inches, SIZE_KEYS, SIZES } from '../config/mockup';
import { VIBES } from '../utils/shop';
import { priceFrom } from '../utils/sizes';

// Further down the page, so it loads after the first screen
const HomePhotoTool = lazy(() => import('../components/custom/HomePhotoTool'));

export default function Home() {
  const { settings, hasSplits } = useStore();
  const { data, ...home } = useFetch('/home');
  return (
    <>
      <Seo description={`Posters from ${rupees(priceFrom(settings.prices))} in four sizes: DC, Marvel, cars, anime and your own photos. Free delivery across India.`} />
      <Hero />
      <Collections />
      <Rows rows={data?.rows} {...home} />
      <Marquee />
      {data?.spotlight && <GalleryWall spotlight={data.spotlight} />}
      <Vibes />
      <Newest products={data?.newest} />
      <BestSellers />
      <BuildYourWall />
      {hasSplits && <SplitPosters />}
      <CustomPrint />
      <HowItWorks />
      <Offers />
      <Reviews />
      <Faq />
    </>
  );
}

const SectionHead = ({ title, text, to, linkText = 'View all' }) => (
  <Reveal className="mb-7 flex items-end justify-between gap-6 lg:mb-10">
    <div>
      <h2 className="section-title">{title}</h2>
      {text && <p className="mt-2 text-ink-soft">{text}</p>}
    </div>
    {to && <Link to={to} className="link shrink-0 text-[.95rem]">{linkText}</Link>}
  </Reveal>
);

/** Tiles in rows that always end straight: 7 becomes 3 + 4, 5 becomes 2 + 3. */
const SPANS = { 1: [12], 2: [6, 6], 3: [4, 4, 4], 4: [3, 3, 3, 3], 5: [6, 6, 4, 4, 4], 6: [4, 4, 4, 4, 4, 4], 7: [4, 4, 4, 3, 3, 3, 3], 8: [3, 3, 3, 3, 3, 3, 3, 3] };
const SPAN = { 12: 'lg:col-span-12', 6: 'lg:col-span-6', 4: 'lg:col-span-4', 3: 'lg:col-span-3' };

function Collections() {
  const { collections, shopReady } = useStore();
  if (shopReady && !collections.length) return null;
  const spans = SPANS[collections.length] || [];
  return (
    <section className="wrap section">
      <SectionHead title="Shop by collection" to="/shop" linkText="All posters" />
      <ul className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-12 lg:gap-6">
        {!shopReady && Array.from({ length: 6 }, (_, i) => <li key={i} className="skeleton h-56 !rounded-2xl sm:h-80 lg:col-span-4" />)}
        {collections.map((c, i) => (
          <Reveal as="li" order={i % 4} key={c.slug} className={`${SPAN[spans[i]] || 'lg:col-span-3'} ${collections.length % 2 && i === 0 ? 'max-lg:col-span-2' : ''}`}><CollectionTile collection={c} /></Reveal>
        ))}
      </ul>
    </section>
  );
}

/** A row of posters for each collection and category marked "Row on the home page" in the admin. */
function Rows({ rows, loading, error, reload }) {
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!loading && !rows?.length) return null;
  return (
    <section className="on-dark bg-ink text-white">
      <div className="wrap section grid grid-cols-1 gap-12 lg:gap-16">
        <h2 className="sr-only">Featured posters</h2>
        {!rows && <div className="skeleton h-[26rem]" />}
        {rows?.map((r) => <PosterRow key={r.to} title={r.name} to={r.to} products={r.products} />)}
      </div>
    </section>
  );
}

function Vibes() {
  return (
    <section className="wrap section !pb-0">
      <SectionHead title="Shop by vibe" text="Pick a mood. We look at the colours of every poster." />
      <ul className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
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

function Newest({ products }) {
  if (products && !products.length) return null;
  return (
    <section className="wrap section">
      <SectionHead title="New arrivals" to="/shop?sort=newest" />
      <ProductGrid even products={products} loading={!products} />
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
    <section className="wrap section !pt-0">
      <SectionHead title="Best sellers" text="A few favourites from every category." to="/shop" />
      {error ? <ErrorState error={error} onRetry={reload} /> : <ProductGrid even products={data?.products} loading={loading} />}
    </section>
  );
}

function SplitPosters() {
  const { settings } = useStore();
  const { data, loading, error, reload } = useFetch('/products?sort=featured&limit=4&type=split');
  if (data && !data.products.length) return null;
  return (
    <section className="wrap section">
      <SectionHead title="3-panel split posters" text={`One wide design across three panels. From ${rupees(settings.prices.split)} a set.`} to="/split-posters" />
      {error ? <ErrorState error={error} onRetry={reload} /> : <ProductGrid products={data?.products} loading={loading} count={4} />}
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
      <SectionHead title="How it works" />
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
    <section className="wrap section !pt-0">
      <SectionHead title="Buy more, get more" text="Mix any posters. The best offer is applied in your cart, and the lowest-priced ones are free." />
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

function Reviews() {
  const { data } = useFetch('/reviews?limit=6');
  const photos = useFetch('/reviews?withImage=true&limit=8').data?.reviews || [];
  const reviews = data?.reviews || [];
  if (!reviews.length) return null;
  return (
    <section className="bg-surface">
      <div className="wrap section">
        <SectionHead title="On your walls" text="What customers say, and how it looks at home." />
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          {reviews.map((r, i) => <Reveal as="li" order={i % 3} key={r._id}><ReviewCard review={{ ...r, image: undefined }} showProduct /></Reveal>)}
        </ul>
        {photos.length > 0 && (
          <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4 lg:gap-6">
            {photos.map((r) => (
              <li key={r._id}><img src={imageUrl(r.image.url, 480)} alt={`Wall photo from ${r.name}`} loading="lazy" className="aspect-square w-full rounded-[10px] object-cover" /></li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function Faq() {
  const { settings } = useStore();
  const { prices, offers, minOrder } = settings;
  const items = [
    ['What sizes do you print?', `${SIZE_KEYS.map((size) => `${size === '13x19' ? inches(size) : `${SIZES[size].name} (${inches(size)})`} for ${rupees(prices[size])}`).join(', ')}. Every poster comes in all four sizes. Frames are not included.`],
    ['Can I print my own photo?', 'Yes, in every size and at the same price as our own posters. Upload a JPG, PNG or WebP photo, place it, and see it on a wall. We tell you if it is too small to print well. Posters of your own photo are paid online.'],
    ['What is a split poster?', 'One wide design printed across three separate sheets. Hang them side by side with a small gap and the picture lines up.'],
    ['Is delivery free?', 'Yes, on every order, anywhere in India.'],
    minOrder > 0 && ['Is there a minimum order?', `Yes, ${rupees(minOrder)}, counted after offers. Your cart shows how much more to add.`],
    ['How long does delivery take?', 'We print and dispatch within 2 to 4 working days. Delivery then usually takes 4 to 8 working days, depending on your pincode.'],
    offers.some((o) => o.kind === 'single') && ['How do the offers apply?', `${offers.filter((o) => o.kind === 'single').map((o) => o.label).join(', ')}. You do not need a code. Your cart picks the mix that frees the most posters, and the lowest-priced ones are free. Your own photos count too. Split sets ${offers.some((o) => o.kind === 'split') ? `have their own offers: ${offers.filter((o) => o.kind === 'split').map((o) => o.label).join(', ')}` : 'are not part of these offers'}.`],
  ].filter(Boolean);
  return (
    <section className="wrap section">
      <div className="mx-auto max-w-3xl">
        <Reveal as="h2" className="section-title mb-7">Questions, answered</Reveal>
        <Accordion items={items} />
      </div>
    </section>
  );
}
