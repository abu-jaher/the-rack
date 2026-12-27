import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Sparkles, Truck, RefreshCw } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductGrid } from '../components/ProductCard';
import { Spinner, EmptyState } from '../components/Common';

const HERO = 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?w=1600&q=80&auto=format&fit=crop';

const Section = ({ title, to, children }) => (
  <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
    <div className="flex items-end justify-between mb-6">
      <h2 className="font-display text-2xl sm:text-3xl text-gray-900">{title}</h2>
      {to && <Link to={to} className="text-sm font-bold text-indigo-600 hover:underline">View all</Link>}
    </div>
    {children}
  </section>
);

const Home = () => {
  const { products, productsState } = useStore();

  if (productsState === 'loading') return <Spinner />;
  if (productsState === 'error' || !products.length) {
    return <div className="max-w-xl mx-auto py-16 px-4"><EmptyState title="We couldn't load the collection" to="/shop" action="Try again">Please refresh in a moment.</EmptyState></div>;
  }

  const byCategory = [...new Set(products.map((p) => p.category))].sort().map((name) => {
    const list = products.filter((p) => p.category === name);
    return { name, count: list.length, image: list[0].image };
  });
  // Newest first: database ids increase over time.
  const newest = [...products].sort((a, b) => b._id.localeCompare(a._id));
  const newIn = byCategory.map((c) => newest.find((p) => p.category === c.name)).concat(newest).filter((p, i, a) => a.indexOf(p) === i).slice(0, 8);
  const under50 = products.filter((p) => p.price < 50 && p.stock > 0).slice(0, 4);
  const coverFor = (gender) => (products.find((p) => p.gender === gender && p.category !== 'Shoes' && p.category !== 'Pants') || products.find((p) => p.gender === gender))?.image;

  return (
    <div className="bg-canvas">
      <section className="relative h-[68vh] min-h-[420px] max-h-[640px] bg-gray-800">
        <img src={HERO} alt="" className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/30 to-transparent" />
        <div className="relative max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex flex-col justify-center text-white">
          <p className="text-xs font-bold uppercase tracking-[0.25em] rise-in">The new collection</p>
          <h1 className="font-display text-5xl sm:text-7xl leading-none mt-4 max-w-xl rise-in">Clothes worth <em className="italic font-light">wearing</em>.</h1>
          <p className="mt-5 max-w-md text-white/85 rise-in">{products.length} pieces across {byCategory.length} departments. Shop them all, or let Iba find your fit.</p>
          <div className="mt-8 flex flex-wrap gap-3 rise-in">
            <Link to="/shop" className="bg-white text-gray-900 px-7 py-3.5 rounded-full font-bold text-sm flex items-center gap-2">Shop now <ArrowRight size={16} /></Link>
            <button onClick={() => window.dispatchEvent(new Event('open-ai-chat'))} className="border border-white/60 px-6 py-3.5 rounded-full font-bold text-sm flex items-center gap-2"><Sparkles size={16} /> Ask Iba</button>
          </div>
        </div>
      </section>

      <div className="bg-white border-b">
        <div className="max-w-7xl mx-auto px-4 py-4 grid sm:grid-cols-3 gap-3 text-sm">
          {[[Truck, 'Free shipping', 'On orders over $100'], [RefreshCw, 'Free returns', 'Within 30 days'], [Sparkles, 'AI stylist', 'Personal help, any time']].map(([Icon, title, sub]) => (
            <div key={title} className="flex items-center gap-3 sm:justify-center">
              <Icon size={18} className="text-indigo-600" />
              <p><b>{title}</b> <span className="text-gray-500">{sub}</span></p>
            </div>
          ))}
        </div>
      </div>

      <Section title="Shop by category">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
          {byCategory.map((c) => (
            <Link key={c.name} to={`/category/${encodeURIComponent(c.name)}`} className="group relative aspect-[3/4] rounded-2xl overflow-hidden bg-gray-300">
              <img src={c.image} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
              <div className="absolute bottom-0 p-4 text-white">
                <p className="font-bold text-lg">{c.name}</p>
                <p className="text-xs text-white/80">{c.count} items</p>
              </div>
            </Link>
          ))}
        </div>
      </Section>

      <Section title="New arrivals" to="/shop?sort=newest"><ProductGrid products={newIn} /></Section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 grid md:grid-cols-2 gap-4">
        {[['women', 'Shop women'], ['men', 'Shop men']].map(([gender, label]) => (
          <Link key={gender} to={`/shop?gender=${gender}`} className="relative h-72 rounded-3xl overflow-hidden bg-gray-800 group">
            <img src={coverFor(gender)} alt="" className="w-full h-full object-cover opacity-80 group-hover:scale-105 transition-transform duration-500" />
            <span className="absolute left-6 bottom-6 bg-white px-6 py-3 rounded-full font-bold text-sm">{label}</span>
          </Link>
        ))}
      </section>

      {under50.length > 0 && <Section title="Under $50" to="/shop?price=0-50"><ProductGrid products={under50} /></Section>}
    </div>
  );
};

export default Home;
