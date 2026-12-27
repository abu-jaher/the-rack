import React from 'react';
import { useStore } from '../context/StoreContext';
import { ProductGrid } from '../components/ProductCard';
import { Breadcrumbs, Spinner, EmptyState } from '../components/Common';

const Wishlist = () => {
  const { products, productsState, wishlist } = useStore();
  if (productsState === 'loading') return <Spinner />;
  const saved = products.filter((p) => wishlist.includes(p._id));
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <Breadcrumbs items={[{ label: 'Wishlist' }]} />
      <h1 className="font-display text-3xl sm:text-4xl mb-6">Wishlist</h1>
      {saved.length ? <ProductGrid products={saved} /> : <EmptyState title="Nothing saved yet">Tap the heart on any product to keep it here.</EmptyState>}
    </div>
  );
};

export default Wishlist;
