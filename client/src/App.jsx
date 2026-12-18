import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import { Spinner } from './components/States';
import { useStore } from './context/StoreContext';
import Category from './pages/Category';
import Collection from './pages/Collection';
import Home from './pages/Home';
import New from './pages/New';
import Product from './pages/Product';
import Shop from './pages/Shop';

// The pages people land on most are in the main file, so their posters start loading sooner. The rest load when opened.
const CustomPrint = lazy(() => import('./pages/CustomPrint'));
const Cart = lazy(() => import('./pages/Cart'));
const CheckoutLayout = lazy(() => import('./components/checkout/CheckoutLayout'));
const Checkout = lazy(() => import('./pages/Checkout'));
const OrderSuccess = lazy(() => import('./pages/OrderSuccess'));
const TrackOrder = lazy(() => import('./pages/TrackOrder'));
const Login = lazy(() => import('./pages/Login'));
const Account = lazy(() => import('./pages/Account'));
const Faq = lazy(() => import('./pages/Faq'));
const Collab = lazy(() => import('./pages/Collab'));
const Polaroids = lazy(() => import('./pages/Polaroids'));
const Policy = lazy(() => import('./pages/Policy'));
const Contact = lazy(() => import('./pages/Contact'));
const NotFound = lazy(() => import('./pages/NotFound'));
const Admin = lazy(() => import('./pages/admin/Admin'));

/** A page that is only open while its switch in Admin > Settings is on. It waits for the live settings, so it never sends people away on a guess. */
function Switch({ on, otherwise, children }) {
  const { settings, settingsReady, offline } = useStore();
  if (!settingsReady && !offline) return <Spinner />;
  return settings[on] ? children : <Navigate to={otherwise} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/admin/*" element={<Suspense fallback={<Spinner />}><Admin /></Suspense>} />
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
        <Route path="custom-print" element={<CustomPrint />} />
        <Route path="polaroids" element={<Switch on="polaroidsEnabled" otherwise="/"><Polaroids /></Switch>} />
        <Route path="cart" element={<Cart />} />
        <Route path="order-success" element={<OrderSuccess />} />
        <Route path="track-order" element={<TrackOrder />} />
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
