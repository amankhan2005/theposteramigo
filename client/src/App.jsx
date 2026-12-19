import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Layout from './components/Layout';
import { Spinner } from './components/States';
import { useStore } from './context/StoreContext';
import Category from './pages/Category';
import Collection from './pages/Collection';
import Home from './pages/Home';
import New from './pages/New';
import Product from './pages/Product';
import Shop from './pages/Shop';
import { ADMIN_HOST, ADMIN_URL, adminOnOwnHost } from './utils/adminHost';

// The pages people land on most are in the main file, so their posters start loading sooner. The rest load when opened.
const CustomPrint = lazy(() => import('./pages/CustomPrint'));
const Cart = lazy(() => import('./pages/Cart'));
const BuildWall = lazy(() => import('./pages/BuildWall'));
const WallCollections = lazy(() => import('./pages/WallCollections'));
const PocketPosters = lazy(() => import('./pages/PocketPosters'));
const CheckoutLayout = lazy(() => import('./components/checkout/CheckoutLayout'));
const Checkout = lazy(() => import('./pages/Checkout'));
const OrderSuccess = lazy(() => import('./pages/OrderSuccess'));
const RequestSent = lazy(() => import('./pages/RequestSent'));
const TrackOrder = lazy(() => import('./pages/TrackOrder'));
const Review = lazy(() => import('./pages/Review'));
const Unsubscribe = lazy(() => import('./pages/Unsubscribe'));
const Login = lazy(() => import('./pages/Login'));
const Account = lazy(() => import('./pages/Account'));
const Faq = lazy(() => import('./pages/Faq'));
const Collab = lazy(() => import('./pages/Collab'));
const Polaroids = lazy(() => import('./pages/Polaroids'));
const Policy = lazy(() => import('./pages/Policy'));
const Contact = lazy(() => import('./pages/Contact'));
const NotFound = lazy(() => import('./pages/NotFound'));
const Admin = lazy(() => import('./pages/admin/Admin'));
const AdminLogin = lazy(() => import('./pages/admin/AdminLogin'));

/** On the live shop the admin panel is on its own subdomain: /admin/orders opens admin.…/orders. */
function ToAdminHost() {
  const { pathname, search } = useLocation();
  useEffect(() => { window.location.replace(`${ADMIN_URL}${pathname.replace(/^\/admin/, '')}${search}`); }, [pathname, search]);
  return <Spinner label="Opening the admin panel" />;
}

/** A page that is only open while its switch in Admin > Settings is on. It waits for the live settings, so it never sends people away on a guess. */
function Switch({ on, otherwise, children }) {
  const { settings, settingsReady, offline } = useStore();
  if (!settingsReady && !offline) return <Spinner />;
  return settings[on] ? children : <Navigate to={otherwise} replace />;
}

export default function App() {
  // The admin subdomain is only the admin panel and its login: no shop pages, header or footer
  if (ADMIN_HOST) {
    return (
      <Suspense fallback={<Spinner />}>
        <Routes>
          <Route path="login" element={<AdminLogin />} />
          <Route path="*" element={<Admin />} />
        </Routes>
      </Suspense>
    );
  }
  return (
    <Routes>
      <Route path="/admin/login" element={adminOnOwnHost ? <ToAdminHost /> : <Suspense fallback={<Spinner />}><AdminLogin /></Suspense>} />
      <Route path="/admin/*" element={adminOnOwnHost ? <ToAdminHost /> : <Suspense fallback={<Spinner />}><Admin /></Suspense>} />
      <Route element={<Suspense fallback={<Spinner />}><CheckoutLayout /></Suspense>}>
        <Route path="checkout" element={<Switch on="websiteOrdersEnabled" otherwise="/cart"><Checkout /></Switch>} />
      </Route>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="shop" element={<Shop />} />
        <Route path="new" element={<New />} />
        <Route path="collections/:slug" element={<Collection />} />
        <Route path="category/:slug" element={<Category />} />
        <Route path="split-posters" element={<Shop fixedType="split" />} />
        <Route path="product/:slug" element={<Product />} />
        <Route path="custom" element={<CustomPrint />} />
        <Route path="custom-print" element={<Navigate to="/custom" replace />} />
        <Route path="build-your-wall" element={<BuildWall />} />
        <Route path="wall-collections" element={<WallCollections />} />
        <Route path="pocket-posters" element={<PocketPosters />} />
        <Route path="polaroids" element={<Switch on="polaroidsEnabled" otherwise="/"><Polaroids /></Switch>} />
        <Route path="cart" element={<Cart />} />
        <Route path="order-success" element={<OrderSuccess />} />
        <Route path="request-sent" element={<RequestSent />} />
        <Route path="track-order" element={<TrackOrder />} />
        <Route path="review" element={<Review />} />
        <Route path="unsubscribe" element={<Unsubscribe />} />
        <Route path="login" element={<Login />} />
        <Route path="account" element={<Account />} />
        <Route path="faq" element={<Faq />} />
        <Route path="collab" element={<Collab />} />
        <Route path="about" element={<Policy page="about" />} />
        <Route path="contact" element={<Contact />} />
        <Route path="policies/:slug" element={<Policy />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
