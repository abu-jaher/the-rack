import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { money } from '../utils/format';

const ProductCard = ({ product }) => {
  const { addToCart, wishlist, toggleWishlist } = useStore();
  const [picking, setPicking] = useState(false);
  const saved = wishlist.includes(product._id);
  const soldOut = product.stock <= 0;

  return (
    <article className="group flex flex-col">
      <div className="relative aspect-[3/4] rounded-2xl overflow-hidden bg-gray-100">
        <Link to={`/product/${product._id}`}>
          <img src={product.image} alt={product.name} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
        </Link>
        {(soldOut || product.stock <= 5) && (
          <span className="absolute top-3 left-3 bg-white text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-full">
            {soldOut ? 'Sold out' : `Only ${product.stock} left`}
          </span>
        )}
        <button
          onClick={() => toggleWishlist(product._id)}
          aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'}
          aria-pressed={saved}
          className="absolute top-3 right-3 bg-white/90 p-2 rounded-full shadow-sm"
        >
          <Heart size={16} className={saved ? 'fill-red-500 text-red-500' : 'text-gray-700'} />
        </button>

        {!soldOut && (
          <div className="absolute inset-x-2 bottom-2 lg:opacity-0 lg:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
            {picking ? (
              <div className="bg-white rounded-xl p-2 shadow-lg">
                <p className="text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-1.5">Select size</p>
                <div className="flex flex-wrap gap-1">
                  {product.sizes.map((size) => (
                    <button
                      key={size}
                      onClick={async () => {
                        setPicking(false);
                        await addToCart(product, size);
                      }}
                      className="min-w-[2rem] px-1.5 py-1 text-xs font-bold border border-gray-200 rounded-lg hover:bg-gray-900 hover:text-white"
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <button onClick={() => setPicking(true)} className="w-full bg-white/95 text-gray-900 text-sm font-bold py-2.5 rounded-xl shadow-sm hover:bg-gray-900 hover:text-white">
                Quick add
              </button>
            )}
          </div>
        )}
      </div>

      <Link to={`/product/${product._id}`} className="mt-3 block">
        <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">{product.category}</p>
        <h3 className="text-sm font-bold text-gray-900 leading-snug line-clamp-2 group-hover:text-indigo-600">{product.name}</h3>
        <p className="text-sm font-extrabold mt-1">{money(product.price)}</p>
      </Link>
    </article>
  );
};

export const ProductGrid = ({ products, className = 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4' }) => (
  <div className={`grid gap-x-4 sm:gap-x-6 gap-y-10 ${className}`}>
    {products.map((p) => <ProductCard key={p._id} product={p} />)}
  </div>
);

export default ProductCard;
