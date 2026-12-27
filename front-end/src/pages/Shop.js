import React, { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { SlidersHorizontal, X, ChevronLeft, ChevronRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductGrid } from '../components/ProductCard';
import { Breadcrumbs, Spinner, EmptyState } from '../components/Common';
import { colorSwatches } from '../utils/format';

const PAGE_SIZE = 12;
const PRICES = [['0-50', 'Under $50'], ['50-100', '$50 to $99'], ['100-', '$100 and over']];
const SORTS = [['featured', 'Featured'], ['newest', 'Newest'], ['price-asc', 'Price: low to high'], ['price-desc', 'Price: high to low'], ['name', 'Name: A to Z']];

const inPrice = (p, range) => {
  const [min, max] = range.split('-').map(Number);
  return p.price >= min && (!max || p.price < max);
};

// Defined outside the page so React keeps focus and scroll position between filter changes.
const Group = ({ label, children }) => (
  <fieldset className="border-b pb-4">
    <legend className="text-xs font-bold uppercase tracking-widest text-gray-500 mb-3">{label}</legend>
    {children}
  </fieldset>
);

// Product listing page. All filters live in the URL, so results can be shared and Back works.
const Shop = () => {
  const { categoryName } = useParams();
  const [params, setParams] = useSearchParams();
  const { products, productsState } = useStore();
  const [filtersOpen, setFiltersOpen] = useState(false);

  const q = params.get('q') || '';
  const gender = params.get('gender') || '';
  const sort = params.get('sort') || 'featured';
  const selected = { category: params.getAll('category'), price: params.getAll('price'), color: params.getAll('color'), size: params.getAll('size') };
  const inStock = params.get('stock') === '1';
  const page = Math.max(1, Number(params.get('page')) || 1);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [categoryName, page]);

  const update = (key, value, { multi = false } = {}) => {
    const next = new URLSearchParams(params);
    if (multi) {
      const values = next.getAll(key);
      next.delete(key);
      (values.includes(value) ? values.filter((v) => v !== value) : [...values, value]).forEach((v) => next.append(key, v));
    } else if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.delete('page');
    setParams(next, { replace: key !== 'page' });
  };

  if (productsState === 'loading') return <Spinner />;

  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const base = products.filter(
    (p) =>
      (!categoryName || p.category.toLowerCase() === categoryName.toLowerCase()) &&
      (!gender || p.gender === gender || p.gender === 'unisex') &&
      words.every((w) => `${p.name} ${p.category} ${p.color} ${p.description}`.toLowerCase().includes(w))
  );
  const list = base.filter(
    (p) =>
      (!selected.category.length || selected.category.includes(p.category)) &&
      (!selected.price.length || selected.price.some((r) => inPrice(p, r))) &&
      (!selected.color.length || selected.color.includes(p.color)) &&
      (!selected.size.length || selected.size.some((s) => p.sizes.includes(s))) &&
      (!inStock || p.stock > 0)
  );
  if (sort === 'price-asc') list.sort((a, b) => a.price - b.price);
  if (sort === 'price-desc') list.sort((a, b) => b.price - a.price);
  if (sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name));
  if (sort === 'newest') list.sort((a, b) => b._id.localeCompare(a._id));

  const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const shown = list.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const unique = (values) => [...new Set(values)];
  const title = q ? `Results for "${q}"` : categoryName || (gender === 'women' ? 'Women' : gender === 'men' ? 'Men' : 'Shop all');
  const chips = Object.entries(selected).flatMap(([key, values]) => values.map((v) => ({ key, v, label: key === 'price' ? PRICES.find((p) => p[0] === v)?.[1] || v : key === 'size' ? `Size ${v}` : v })));
  const clearAll = () => setParams(new URLSearchParams(Object.entries({ q, gender }).filter(([, v]) => v)), { replace: true });

  const check = (key, value, label) => (
    <label key={value} className="flex items-center gap-2 text-sm py-1 cursor-pointer">
      <input type="checkbox" checked={selected[key].includes(value)} onChange={() => update(key, value, { multi: true })} className="accent-indigo-600" />
      {label}
    </label>
  );

  const filters = (
    <div className="space-y-5">
      {!categoryName && <Group label="Category">{unique(base.map((p) => p.category)).sort().map((c) => check('category', c, c))}</Group>}
      <Group label="Price">{PRICES.map(([v, l]) => check('price', v, l))}</Group>
      <Group label="Size">
        <div className="flex flex-wrap gap-1.5">
          {unique(base.flatMap((p) => p.sizes)).map((s) => (
            <button key={s} aria-pressed={selected.size.includes(s)} onClick={() => update('size', s, { multi: true })} className={`min-w-[2.5rem] px-2 py-1.5 text-xs font-bold rounded-lg border ${selected.size.includes(s) ? 'bg-gray-900 text-white border-gray-900' : 'bg-white border-gray-200'}`}>{s}</button>
          ))}
        </div>
      </Group>
      <Group label="Color">
        <div className="max-h-52 overflow-y-auto">
          {unique(base.map((p) => p.color).filter(Boolean)).sort().map((c) => check('color', c, <><span className="w-3.5 h-3.5 rounded-full border border-gray-300" style={{ background: colorSwatches[c] || '#d1d5db' }} />{c}</>))}
        </div>
      </Group>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={inStock} onChange={() => update('stock', inStock ? '' : '1')} className="accent-indigo-600" /> In stock only</label>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <Breadcrumbs items={categoryName ? [{ label: 'Shop', to: '/shop' }, { label: categoryName }] : [{ label: title }]} />
      <h1 className="font-display text-3xl sm:text-4xl">{title}</h1>
      <p className="text-sm text-gray-500 mt-1">{list.length} {list.length === 1 ? 'product' : 'products'}</p>

      <div className="flex gap-8 mt-6">
        <aside className="hidden lg:block w-56 flex-shrink-0">{filters}</aside>
        <div className="flex-grow min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-5">
            <button onClick={() => setFiltersOpen(true)} className="lg:hidden flex items-center gap-2 border rounded-xl px-3 py-2 text-sm font-bold bg-white"><SlidersHorizontal size={14} /> Filters</button>
            {chips.map((c) => (
              <button key={c.key + c.v} onClick={() => update(c.key, c.v, { multi: true })} className="flex items-center gap-1 bg-indigo-50 text-indigo-700 text-xs font-bold px-3 py-1.5 rounded-full">{c.label}<X size={12} /></button>
            ))}
            {chips.length > 0 && <button onClick={clearAll} className="text-xs underline text-gray-500">Clear all</button>}
            <select value={sort} onChange={(e) => update('sort', e.target.value === 'featured' ? '' : e.target.value)} aria-label="Sort products" className="ml-auto bg-white border rounded-xl text-sm px-3 py-2">
              {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>

          {shown.length ? <ProductGrid products={shown} className="grid-cols-2 md:grid-cols-3" /> : (
            <EmptyState title="No products match" action="See everything">Try removing a filter or searching for something else.</EmptyState>
          )}

          {pages > 1 && (
            <nav aria-label="Pagination" className="flex justify-center items-center gap-1 mt-10">
              <button disabled={current === 1} onClick={() => update('page', String(current - 1))} aria-label="Previous page" className="p-2 disabled:text-gray-300"><ChevronLeft size={18} /></button>
              {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
                <button key={n} aria-current={n === current ? 'page' : undefined} onClick={() => update('page', String(n))} className={`w-9 h-9 rounded-full text-sm font-bold ${n === current ? 'bg-gray-900 text-white' : 'hover:bg-gray-200'}`}>{n}</button>
              ))}
              <button disabled={current === pages} onClick={() => update('page', String(current + 1))} aria-label="Next page" className="p-2 disabled:text-gray-300"><ChevronRight size={18} /></button>
            </nav>
          )}
        </div>
      </div>

      {filtersOpen && (
        <div className="fixed inset-0 z-[1000] lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setFiltersOpen(false)} />
          <div className="absolute left-0 top-0 h-full w-80 max-w-[85%] bg-white flex flex-col">
            <div className="flex justify-between items-center p-4 border-b"><b>Filters</b><button onClick={() => setFiltersOpen(false)} aria-label="Close filters"><X /></button></div>
            <div className="flex-grow overflow-y-auto p-4">{filters}</div>
            <button onClick={() => setFiltersOpen(false)} className="m-4 bg-gray-900 text-white py-3 rounded-xl font-bold">Show {list.length} results</button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Shop;
