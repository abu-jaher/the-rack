import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { StoreProvider, useStore } from './context/StoreContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import CartDrawer from './components/CartDrawer';
import AIChat from './components/AIChat';
import AuthModal from './components/AuthModal';
import Home from './pages/Home';
import Shop from './pages/Shop';
import ProductDetails from './pages/ProductDetails';
import Cart from './pages/Cart';
import Checkout from './pages/Checkout';
import CheckoutComplete from './pages/CheckoutComplete';
import OrderConfirmation from './pages/OrderConfirmation';
import Orders from './pages/Orders';
import OrderDetail from './pages/OrderDetail';
import Wishlist from './pages/Wishlist';
import Info from './pages/Info';
import NotFound from './pages/NotFound';

const Toast = () => {
  const { toast } = useStore();
  if (!toast) return null;
  return (
    <div role="status" className={`fixed top-4 left-1/2 -translate-x-1/2 z-[1100] w-max max-w-[90vw] px-5 py-3 rounded-full text-sm font-bold text-white shadow-xl ${toast.type === 'error' ? 'bg-red-600' : 'bg-gray-900'}`}>
      {toast.text}
    </div>
  );
};

function Layout() {
  const { setUserEmail, refreshCart } = useStore();
  const { pathname } = useLocation();
  const inCheckout = pathname.startsWith('/checkout'); // distraction-free checkout

  useEffect(() => {
    if (document.getElementById('avsb')) return undefined;
    const script = document.createElement('script');
    script.id = 'avsb';
    script.src = 'https://cdn.avsb.cloud/snippet.js?id=cmpz3f7hf000704l4o2idt6my';
    script.async = true;
    document.head.appendChild(script);
    return () => document.getElementById('avsb')?.remove();
  }, []);

  const handleLogin = (email) => {
    setUserEmail(email);
    refreshCart();
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {!inCheckout && <Navbar />}
      <main className="flex-grow">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/shop" element={<Shop />} />
          <Route path="/category/:categoryName" element={<Shop />} />
          <Route path="/product/:id" element={<ProductDetails />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/checkout/complete" element={<CheckoutComplete />} />
          <Route path="/order-confirmation/:id" element={<OrderConfirmation />} />
          <Route path="/orders" element={<Orders />} />
          <Route path="/orders/:id" element={<OrderDetail />} />
          <Route path="/wishlist" element={<Wishlist />} />
          <Route path="/help/:topic" element={<Info />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      {!inCheckout && <Footer />}
      {!inCheckout && <AIChat />}
      <CartDrawer />
      <Toast />
      <AuthModal onSuccess={handleLogin} />
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <StoreProvider>
        <Layout />
      </StoreProvider>
    </BrowserRouter>
  );
}

export default App;
