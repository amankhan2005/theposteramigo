import React from 'react';
import { createRoot } from 'react-dom/client';
import { LucideProvider } from 'lucide-react';
import { HelmetProvider } from 'react-helmet-async';
import { Toaster } from 'react-hot-toast';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { MotionRoot } from './components/Motion';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { StoreProvider } from './context/StoreContext';
import { theme } from './theme';
import './index.css';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <HelmetProvider>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <StoreProvider>
          <AuthProvider>
            <CartProvider>
              {/* One line thickness for every icon */}
              <LucideProvider strokeWidth={1.75}><MotionRoot><App /></MotionRoot></LucideProvider>
              <Toaster position="top-center" toastOptions={{ duration: 4000, style: { background: theme.ink, color: theme.white, borderRadius: '999px', padding: '10px 18px' } }} />
            </CartProvider>
          </AuthProvider>
        </StoreProvider>
      </BrowserRouter>
    </HelmetProvider>
  </React.StrictMode>
);
