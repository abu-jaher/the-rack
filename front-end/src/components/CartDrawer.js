import React, { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import CartLine, { FreeShippingBar } from './CartLine';
import { money } from '../utils/format';

const CartDrawer = () => {
  const { drawerOpen, setDrawerOpen, cart, count, subtotal } = useStore();
  const { pathname } = useLocation();
  const close = () => setDrawerOpen(false);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname, setDrawerOpen]);
  useEffect(() => {
    if (!drawerOpen) return undefined;
    const onKey = (e) => e.key === 'Escape' && setDrawerOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen, setDrawerOpen]);

  if (!drawerOpen) return null;

  return (
    <div className="fixed inset-0 z-[1000]" role="dialog" aria-label="Shopping cart">
      <div className="absolute inset-0 bg-black/40" onClick={close} />
      <aside className="absolute right-0 top-0 h-full w-full max-w-md bg-white shadow-2xl flex flex-col">
        <header className="flex items-center justify-between px-5 py-4 border-b">
          <h2 className="font-bold text-lg">Your cart ({count})</h2>
          <button onClick={close} aria-label="Close cart" className="p-2"><X size={20} /></button>
        </header>
        {cart.length === 0 ? (
          <div className="flex-grow flex flex-col items-center justify-center gap-4">
            <p className="text-gray-500">Your cart is empty.</p>
            <Link to="/shop" onClick={close} className="bg-gray-900 text-white px-6 py-3 rounded-full text-sm font-bold">Start shopping</Link>
          </div>
        ) : (
          <>
            <div className="px-5 py-3 border-b"><FreeShippingBar /></div>
            <div className="flex-grow overflow-y-auto px-5 divide-y">
              {cart.map((item) => <CartLine key={item._id} item={item} onNavigate={close} />)}
            </div>
            <footer className="p-5 border-t space-y-3">
              <div className="flex justify-between font-extrabold"><span>Subtotal</span><span>{money(subtotal)}</span></div>
              <Link to="/checkout" onClick={close} className="block text-center bg-gray-900 text-white py-3.5 rounded-2xl font-bold hover:bg-indigo-600">Checkout</Link>
              <Link to="/cart" onClick={close} className="block text-center border border-gray-200 py-3 rounded-2xl font-bold text-sm">View cart</Link>
            </footer>
          </>
        )}
      </aside>
    </div>
  );
};

export default CartDrawer;
