import React from 'react';
import { Link } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import CartLine, { FreeShippingBar } from '../components/CartLine';
import { Breadcrumbs, Spinner, EmptyState } from '../components/Common';
import { money } from '../utils/format';

const Cart = () => {
  const { cart, cartLoading, count, subtotal, config } = useStore();
  if (cartLoading) return <Spinner />;

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <Breadcrumbs items={[{ label: 'Cart' }]} />
      <h1 className="font-display text-3xl sm:text-4xl mb-6">Your cart {count > 0 && <span className="text-gray-400">({count})</span>}</h1>
      {cart.length === 0 ? (
        <EmptyState title="Your cart is empty">Find something you like and it will show up here.</EmptyState>
      ) : (
        <div className="grid lg:grid-cols-3 gap-8 items-start">
          <div className="lg:col-span-2 bg-white rounded-3xl border px-5 divide-y">
            {cart.map((item) => <CartLine key={item._id} item={item} />)}
          </div>
          <aside className="bg-white rounded-3xl border p-6 space-y-4 lg:sticky lg:top-40">
            <FreeShippingBar />
            <div className="flex justify-between text-sm"><span>Subtotal</span><span>{money(subtotal)}</span></div>
            <div className="flex justify-between text-sm"><span>Standard shipping</span><span>{subtotal >= config.freeShippingThreshold ? 'Free' : money(config.standardShipping)}</span></div>
            <p className="text-xs text-gray-500">{config.promoEnabled ? 'Promo codes, delivery options and any tax are applied at checkout.' : 'Delivery options and any tax are applied at checkout.'}</p>
            <Link to="/checkout" className="flex justify-center items-center gap-2 bg-gray-900 text-white py-4 rounded-2xl font-bold hover:bg-indigo-600"><Lock size={14} /> Checkout</Link>
            <Link to="/shop" className="block text-center text-sm text-indigo-600 font-bold">Continue shopping</Link>
          </aside>
        </div>
      )}
    </div>
  );
};

export default Cart;
