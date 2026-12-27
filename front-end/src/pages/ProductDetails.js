import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Heart, ShoppingBag, Truck, RefreshCw, ShieldCheck } from 'lucide-react';
import api from '../utils/api';
import { useStore } from '../context/StoreContext';
import { ProductGrid } from '../components/ProductCard';
import { Breadcrumbs, Spinner, EmptyState, QuantityStepper } from '../components/Common';
import { money, colorSwatches } from '../utils/format';

const recentIds = () => {
  try {
    return JSON.parse(localStorage.getItem('recentlyViewed')) || [];
  } catch (_) {
    return [];
  }
};

const ProductDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { products, addToCart, wishlist, toggleWishlist, config } = useStore();
  const [product, setProduct] = useState(null);
  const [state, setState] = useState('loading');
  const [size, setSize] = useState('');
  const [sizeError, setSizeError] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [image, setImage] = useState(0);
  const [origin, setOrigin] = useState(null);
  const [busy, setBusy] = useState(false);
  const [recent, setRecent] = useState([]);

  useEffect(() => {
    let active = true;
    setState('loading');
    setSize('');
    setSizeError(false);
    setQuantity(1);
    setImage(0);
    window.scrollTo(0, 0);
    api
      .get(`/products/${id}`)
      .then((res) => {
        if (!active) return;
        setProduct(res.data);
        setState('ready');
        const before = recentIds().filter((x) => x !== id);
        setRecent(before.slice(0, 4));
        try {
          localStorage.setItem('recentlyViewed', JSON.stringify([id, ...before].slice(0, 8)));
        } catch (_) {}
      })
      .catch(() => active && setState('missing'));
    return () => { active = false; };
  }, [id]);

  if (state === 'loading') return <Spinner />;
  if (state === 'missing') return <div className="max-w-xl mx-auto py-16 px-4"><EmptyState title="We couldn't find that product" /></div>;

  const inStock = product.stock > 0;
  const saved = wishlist.includes(product._id);
  const related = products.filter((p) => p.category === product.category && p._id !== product._id).slice(0, 4);
  const viewed = recent.map((r) => products.find((p) => p._id === r)).filter(Boolean);

  const add = async (buyNow) => {
    if (!size) return setSizeError(true);
    setBusy(true);
    const ok = await addToCart(product, size, quantity, { openDrawer: !buyNow });
    setBusy(false);
    if (ok && buyNow) navigate('/checkout');
  };

  const zoom = (e) => {
    const box = e.currentTarget.getBoundingClientRect();
    setOrigin(`${((e.clientX - box.left) / box.width) * 100}% ${((e.clientY - box.top) / box.height) * 100}%`);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <Breadcrumbs items={[{ label: product.category, to: `/category/${encodeURIComponent(product.category)}` }, { label: product.name }]} />

      <div className="grid lg:grid-cols-2 gap-8 lg:gap-14">
        <div>
          <div onMouseMove={zoom} onMouseLeave={() => setOrigin(null)} className="aspect-[4/5] rounded-3xl overflow-hidden bg-gray-100 cursor-zoom-in">
            <img src={product.images[image]} alt={product.name} className="w-full h-full object-cover transition-transform duration-200" style={origin ? { transform: 'scale(1.8)', transformOrigin: origin } : undefined} />
          </div>
          {product.images.length > 1 && (
            <div className="flex gap-2 mt-3">
              {product.images.map((src, i) => (
                <button key={src} onClick={() => setImage(i)} aria-label={`Image ${i + 1}`} className={`w-16 h-20 rounded-xl overflow-hidden border-2 ${i === image ? 'border-gray-900' : 'border-transparent'}`}><img src={src} alt="" className="w-full h-full object-cover" /></button>
              ))}
            </div>
          )}
        </div>

        <div>
          <p className="text-xs font-bold text-indigo-600 uppercase tracking-widest">{product.category}</p>
          <h1 className="font-display text-3xl sm:text-4xl mt-2">{product.name}</h1>
          <p className="text-2xl font-extrabold mt-3">{money(product.price)}</p>
          <p className="mt-4 text-gray-600">{product.description}</p>

          {product.color && (
            <p className="mt-6 flex items-center gap-2 text-sm">
              Color: <b>{product.color}</b>
              <span className="w-5 h-5 rounded-full border border-gray-300" style={{ background: colorSwatches[product.color] || '#d1d5db' }} />
            </p>
          )}

          <fieldset className="mt-6">
            <legend className="text-sm font-bold mb-2">{product.category === 'Shoes' ? 'Size (US)' : 'Size'}</legend>
            <div className="flex flex-wrap gap-2">
              {product.sizes.map((s) => (
                <button key={s} aria-pressed={size === s} onClick={() => { setSize(s); setSizeError(false); }} className={`min-w-[3rem] px-3 py-2.5 rounded-xl border text-sm font-bold ${size === s ? 'bg-gray-900 text-white border-gray-900' : 'bg-white border-gray-200 hover:border-gray-900'}`}>{s}</button>
              ))}
            </div>
            {sizeError && <p role="alert" className="text-red-600 text-sm mt-2">Please choose a size.</p>}
          </fieldset>

          <p className={`mt-4 text-sm font-medium ${!inStock ? 'text-red-600' : product.stock <= 5 ? 'text-amber-700' : 'text-green-700'}`}>
            {!inStock ? 'Out of stock' : product.stock <= 5 ? `Only ${product.stock} left` : 'In stock'}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <QuantityStepper value={quantity} max={Math.max(1, Math.min(10, product.stock))} onChange={setQuantity} />
            <button onClick={() => add(false)} disabled={!inStock || busy} className="flex-1 min-w-[12rem] bg-indigo-600 text-white py-3.5 rounded-2xl font-bold flex justify-center items-center gap-2 hover:bg-indigo-700 disabled:bg-gray-300">
              <ShoppingBag size={18} /> Add to cart
            </button>
            <button onClick={() => toggleWishlist(product._id)} aria-pressed={saved} aria-label="Save to wishlist" className="p-3.5 rounded-2xl border border-gray-200 bg-white">
              <Heart size={18} className={saved ? 'fill-red-500 text-red-500' : ''} />
            </button>
          </div>
          <button onClick={() => add(true)} disabled={!inStock || busy} className="w-full mt-3 bg-gray-900 text-white py-3.5 rounded-2xl font-bold disabled:bg-gray-300">Buy now</button>

          <ul className="mt-6 text-sm text-gray-600 space-y-2">
            <li className="flex gap-2"><Truck size={16} /> Free standard shipping over ${config.freeShippingThreshold}</li>
            <li className="flex gap-2"><RefreshCw size={16} /> Free returns within 30 days</li>
            <li className="flex gap-2"><ShieldCheck size={16} /> Secure payment by Stripe</li>
          </ul>

          <div className="mt-6 border-t divide-y">
            <details className="py-4">
              <summary className="font-bold cursor-pointer">Product details</summary>
              <p className="text-sm text-gray-600 mt-2">{product.description} Color: {product.color}. Made for: {product.gender === "unisex" ? "everyone" : product.gender}.</p>
            </details>
            <details className="py-4">
              <summary className="font-bold cursor-pointer">Shipping and returns</summary>
              <p className="text-sm text-gray-600 mt-2">Standard delivery takes 5 to 7 business days ({money(config.standardShipping)}, free over ${config.freeShippingThreshold}). Express takes 1 to 2 business days ({money(config.expressShipping)}). Free returns within 30 days.</p>
            </details>
          </div>
        </div>
      </div>

      {related.length > 0 && (<section className="mt-16"><h2 className="font-display text-2xl mb-6">You may also like</h2><ProductGrid products={related} /></section>)}
      {viewed.length > 0 && (<section className="mt-16"><h2 className="font-display text-2xl mb-6">Recently viewed</h2><ProductGrid products={viewed} /></section>)}
    </div>
  );
};

export default ProductDetails;
