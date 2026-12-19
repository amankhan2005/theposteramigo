import { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ChevronRight, ImagePlus, RefreshCcw, Ruler, ShieldCheck, Star, Truck } from 'lucide-react';
import BottomBar from '../components/BottomBar';
import { InstagramIcon } from '../components/BrandIcons';
import { OrdersNote } from '../components/CartParts';
import Breadcrumb from '../components/Breadcrumb';
import { Reveal } from '../components/Motion';
import Price, { CountUp } from '../components/Price';
import { usePhotoPoster } from '../components/custom/usePhotoPoster';
import ComboOffers from '../components/product/ComboOffers';
import DeliveryCheck from '../components/product/DeliveryCheck';
import Gallery from '../components/product/Gallery';
import { SizeGuide } from '../components/product/SizeComparison';
import ProductGrid from '../components/ProductGrid';
import QtyStepper from '../components/QtyStepper';
import { ReviewCard, ReviewForm } from '../components/Reviews';
import Seo from '../components/Seo';
import SizePicker from '../components/product/SizePicker';
import { ErrorState } from '../components/States';
import { inches, sheetOf } from '../config/mockup';
import { productToCartItem, useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';
import { useFetch } from '../hooks/useFetch';
import { useOnScreen } from '../hooks/useOnScreen';
import { plural, rupees } from '../utils/format';
import { imageUrl } from '../utils/image';
import { IMAGE_TYPES, withoutHeic } from '../utils/files';
import { firstOption, pocketIsNew, shortName, sizeLabel } from '../utils/sizes';
import { TOKENS } from '../utils/tokens';
import NotFound from './NotFound';

const MAX = 20;

export default function Product() {
  const { slug } = useParams();
  const { data, loading, error, reload } = useFetch(`/products/${slug}`);
  if (error?.status === 404) return <NotFound what="poster" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading || !data) return <ProductSkeleton />;
  return <ProductView key={data.product._id} {...data} />;
}

function ProductView({ product, related }) {
  const { settings } = useStore();
  const dispatch = TOKENS['dispatch time'](settings);
  const { add } = useCart();
  const navigate = useNavigate();
  const { options, rating, title } = product;
  const split = product.type === 'split';
  // A4 unless the link asks for a size (the pocket row opens Pocket)
  const [size, setSize] = useState(() => {
    const wanted = new URLSearchParams(window.location.search).get('size');
    return (options.find((o) => o.size === wanted) || firstOption(options))?.size;
  });
  const [qty, setQty] = useState(1);
  const [guide, setGuide] = useState(false);
  const [buttons, buttonsSeen] = useOnScreen();
  const reviews = useFetch(`/reviews?product=${product._id}&limit=20`).data?.reviews || [];

  const option = options.find((o) => o.size === size);
  const set = product.type === 'set';

  // "Tap to try your photo" and the upload card: the photo goes to the poster maker, in this size when it can
  const photoInput = useRef(null);
  const { choose, setSize: setPhotoSize } = usePhotoPoster();
  const tryPhoto = () => photoInput.current?.click();
  const openPhoto = async (file) => {
    if (!file) return;
    await choose(await withoutHeic(file));
    if (size && !split && !set) setPhotoSize(size);
    navigate('/custom');
  };
  const soldOut = product.stockStatus === 'out_of_stock' || !option;
  const total = option && option.price * qty;
  const description = product.description || `${title}, ${split ? 'a split poster in three panels' : set ? `a set of ${product.count || 'several'} posters` : 'an art print in five sizes, from Pocket (A6) to 13 × 19 inches'}.`;

  const { category } = product;
  const shelf = category?.collection;
  const crumbs = [
    ...(shelf ? [[shelf.name, `/collections/${shelf.slug}`]] : []),
    ...(category && category.name !== shelf?.name ? [[category.name, `/category/${category.slug}`]] : []),
    [title, `/product/${product.slug}`],
  ];

  const addToCart = (e) => add(productToCartItem(product, { qty, size }), { from: e.currentTarget });
  const buyNow = () => {
    add(productToCartItem(product, { qty, size }), { open: false });
    navigate('/checkout', { state: { buyNow: true } });
  };
  // Orders on Instagram: the poster goes in the cart, and the cart opens on its Order on Instagram button
  const orderOnInstagram = (e) => add(productToCartItem(product, { qty, size }), { from: e.currentTarget });
  const instagram = !settings.websiteOrdersEnabled;

  return (
    <div className="wrap pb-16 pt-5 lg:pb-24 lg:pt-8" data-poster>
      <Seo
        title={title}
        description={`${description} ${rupees(option?.price)}, with free delivery across India.`}
        image={imageUrl(product.images[0]?.url, 1200)}
        type="product"
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: title,
          description,
          image: product.images.map((i) => i.url),
          brand: { '@type': 'Brand', name: 'The Poster Amigo' },
          offers: offersFor(options, soldOut),
          ...(rating && { aggregateRating: { '@type': 'AggregateRating', ratingValue: rating.average.toFixed(1), reviewCount: rating.count } }),
        }}
      />
      <Breadcrumb items={crumbs} />
      <div className="mt-4 grid gap-x-14 gap-y-6 lg:grid-cols-[7fr_6fr] xl:gap-x-16">
        <Gallery product={product} size={size} onTry={split || set ? undefined : tryPhoto} />
        <input ref={photoInput} type="file" accept={[...IMAGE_TYPES, '.heic', '.heif'].join(',')} className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => { openPhoto(e.target.files[0]); e.target.value = ''; }} />

        <Reveal className="min-w-0">
          {product.isNew && <span className="tilt mb-3">New drop</span>}
          <h1 className="display text-[clamp(2rem,4.5vw,3.25rem)]">{title}</h1>
          {set && <p className="mt-1 font-medium">Set of {product.count || product.images.length} posters, {sizeLabel({ size: product.setSize || 'a4' })} each</p>}
          {product.code && <p className="mt-1.5 text-xs tracking-wide text-ink-soft">Code <span className="select-all font-semibold text-ink">{product.code}</span></p>}
          {rating && (
            <p className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <Star size={20} className="fill-brand text-ink" aria-hidden="true" />
              <span>{rating.average.toFixed(1)}/5 · {plural(rating.count, 'review')}</span>
              <a href="#reviews" className="font-medium underline decoration-brand decoration-2 underline-offset-4">See their experiences</a>
            </p>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
            <Price oldFirst option={option} className="gap-x-3 text-[2rem] leading-none" oldClass="text-2xl" />
            {option?.compareAt && <span className="animate-pop whitespace-nowrap rounded-full bg-ink px-4 py-1.5 text-sm font-bold text-white">Save {rupees(option.compareAt - option.price)}</span>}
          </div>
          <p className="mt-3 text-sm text-ink-soft">Taxes included. Free delivery across India{settings.minOrder > 0 && ` · Minimum order ${rupees(settings.minOrder)}`}</p>

          <OtherFormat product={product} />

          {options.length > 0 && !set && (
            <div className="mt-6">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="font-medium">{split ? 'Size of the set' : 'Size'}</span>
                <button type="button" onClick={() => setGuide(true)} className="inline-flex min-h-[2rem] items-center gap-1.5 text-sm font-medium underline decoration-ink/30 underline-offset-4 hover:decoration-brand"><Ruler size={16} aria-hidden="true" /> Size guide</button>
              </div>
              <SizePicker options={options} value={size} onChange={setSize} badges={pocketIsNew(settings) ? { pocket: 'New' } : {}} />
              {size === 'pocket' && <p className="mt-2 text-sm text-ink-soft">Pocket is A6, 10.5 × 14.8 cm: for desks, mirrors and notebooks.</p>}
            </div>
          )}

          <div className="mt-6">
            <span className="mb-2.5 block font-medium" aria-hidden="true">Quantity</span>
            <QtyStepper box value={qty} max={MAX} onChange={setQty} />
          </div>

          {!soldOut && !set && (size !== 'pocket' || settings.pocket?.inCombo) && <ComboOffers product={product} size={size} />}

          {!split && !set && (
            <button type="button" onClick={tryPhoto} className="box box-press mt-6 flex w-full items-center gap-4 p-4 text-left">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-brand"><ImagePlus size={20} aria-hidden="true" /></span>
              <span className="min-w-0 flex-1">
                <span className="block font-bold">Upload a photo</span>
                <span className="block text-sm text-ink-soft">From your gallery. Each photo makes one poster, in any size.</span>
              </span>
              <ChevronRight size={20} aria-hidden="true" />
            </button>
          )}

          <div ref={buttons} className="mt-7 grid gap-3">
            <button type="button" className="btn-dark btn-pop min-h-[3.5rem] w-full text-lg" disabled={soldOut} onClick={addToCart}>{soldOut ? 'Sold out' : <span>Add to cart · <CountUp value={total} /></span>}</button>
            {instagram ? (
              <button type="button" className="btn-primary btn-pop min-h-[3.5rem] w-full text-lg" disabled={soldOut} onClick={orderOnInstagram}><InstagramIcon size={20} /> Order on Instagram</button>
            ) : (
              <button type="button" className="btn-primary min-h-[3.5rem] w-full text-lg" disabled={soldOut} onClick={buyNow}>Buy now</button>
            )}
          </div>
          {instagram && <OrdersNote className="mt-3" />}
          <ul className="mt-5 grid grid-cols-3 gap-2 rounded-2xl border-2 border-ink/10 bg-white py-3 text-center text-xs sm:text-sm">
            {(instagram ? TRUST_INSTAGRAM : TRUST).map(([Icon, text]) => <li key={text} className="flex flex-col items-center gap-1.5"><Icon size={20} aria-hidden="true" /> {text}</li>)}
          </ul>

          <DeliveryCheck />

          {product.description && (
            <section className="mt-8 border-t border-line pt-6"><h2 className="text-xl">Description</h2><p className="mt-2 max-w-prose whitespace-pre-line text-ink-soft">{product.description}</p></section>
          )}
          {option && (
            <section className="mt-8 border-t border-line pt-6">
              <h2 className="text-xl">Details</h2>
              <dl className="mt-3 divide-y divide-line">
                <Detail name={split ? 'Each panel' : 'Size'}>{set ? `${inches(product.setSize || 'a4')} (${sheetOf(product.setSize || 'a4').cm}) each` : `${inches(size)} (${sheetOf(size).cm})`}</Detail>
                {split && <Detail name="In the set">3 separate {shortName(size)} panels that make one picture. Hang them with a small gap.</Detail>}
                {settings.paper && <Detail name="Paper">{settings.paper}</Detail>}
                <Detail name="Frame">Not included</Detail>
                <Detail name="Delivery">{dispatch && `Printed and sent in ${dispatch}. `}<Link to="/policies/shipping" className="underline underline-offset-2 hover:text-ink">Delivery details</Link></Detail>
              </dl>
            </section>
          )}
        </Reveal>
      </div>

      <section id="reviews" className="scroll-mt-20 pt-16 lg:pt-24">
        <Reveal><span className="eyebrow">What people say</span><h2 className="section-title">Reviews</h2></Reveal>
        <Reveal className="mt-6 grid gap-6 lg:grid-cols-[7fr_6fr] lg:gap-16">
          {reviews.length ? (
            <ul className="grid content-start gap-4 sm:grid-cols-2">{reviews.map((r) => <li key={r._id}><ReviewCard review={r} /></li>)}</ul>
          ) : (
            <p className="text-ink-soft">No reviews yet. Own this poster? Be the first to write one.</p>
          )}
          <ReviewForm productId={product._id} />
        </Reveal>
      </section>

      {related.length > 0 && (
        <section className="pt-16 lg:pt-24">
          <Reveal className="mb-8"><span className="eyebrow">Keep looking</span><h2 className="section-title">You may also like</h2></Reveal>
          <ProductGrid even products={related} />
        </section>
      )}

      {guide && <SizeGuide src={product.images[0]?.url} options={options} value={size} onClose={() => setGuide(false)} />}
      <BottomBar shown={!buttonsSeen}>
        <p className="shrink-0 leading-tight"><span className="block text-lg font-bold tabular-nums">{rupees(total)}</span><span className="text-xs text-ink-soft">{size && sizeLabel({ size })}{qty > 1 && ` × ${qty}`}</span></p>
        <button type="button" className="btn-dark flex-1" disabled={soldOut} onClick={addToCart}>{soldOut ? 'Sold out' : 'Add to cart'}</button>
      </BottomBar>
    </div>
  );
}

const TRUST = [[Truck, 'Free delivery'], [ShieldCheck, 'Secure payment'], [RefreshCcw, 'Replacement if damaged']];
const TRUST_INSTAGRAM = [[Truck, 'Free delivery'], [InstagramIcon, 'Order in our DMs'], [RefreshCcw, 'Replacement if damaged']];

const Detail = ({ name, children }) => (
  <div className="grid grid-cols-[7rem_1fr] gap-4 py-3"><dt className="font-medium">{name}</dt><dd className="text-ink-soft">{children}</dd></div>
);

/** Prices for search engines: one offer per size. */
function offersFor(options, soldOut) {
  if (!options.length) return undefined;
  const all = options.map((o) => o.price);
  return {
    '@type': 'AggregateOffer', priceCurrency: 'INR', lowPrice: Math.min(...all), highPrice: Math.max(...all), offerCount: all.length,
    offers: options.map(({ size, price }) => ({
      '@type': 'Offer', name: sizeLabel({ size }, { long: true }), price, priceCurrency: 'INR', availability: `https://schema.org/${soldOut ? 'OutOfStock' : 'InStock'}`,
      shippingDetails: {
        '@type': 'OfferShippingDetails',
        shippingRate: { '@type': 'MonetaryAmount', value: 0, currency: 'INR' },
        shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'IN' },
      },
    })),
  };
}

/** The same design as a single poster or as a split set. They are separate products because the artwork is a different shape. */
function OtherFormat({ product }) {
  if (!product.counterpart) return null;
  const split = product.type === 'split';
  return <p className="mt-4"><Link to={`/product/${product.counterpart.slug}`} className="link">Also available as {split ? 'a single poster' : 'a split set of 3 panels'}</Link></p>;
}

const ProductSkeleton = () => (
  <div className="wrap grid min-h-screen content-start gap-8 py-10 lg:grid-cols-[7fr_6fr] lg:gap-16" role="status" aria-label="Loading poster">
    <div className="skeleton aspect-square !rounded-2xl" />
    <div className="space-y-4">
      <div className="skeleton h-12 w-3/4" /><div className="skeleton h-9 w-32" /><div className="skeleton h-12 !rounded-full" /><div className="skeleton h-36" /><div className="skeleton h-14 !rounded-full" />
    </div>
  </div>
);
