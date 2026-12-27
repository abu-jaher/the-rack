import React from 'react';
import { Link } from 'react-router-dom';
import { Loader, Minus, Plus, ChevronRight } from 'lucide-react';

export const Spinner = () => (
  <div className="flex flex-col items-center justify-center min-h-[50vh] gap-3">
    <Loader size={32} className="animate-spin text-indigo-600" />
    <p className="text-sm text-gray-500">Loading. The server can take a moment to wake up.</p>
  </div>
);

export const EmptyState = ({ title, children, action = 'Continue shopping', to = '/shop' }) => (
  <div className="text-center py-20 px-4 bg-white rounded-3xl border border-dashed border-gray-300">
    <p className="font-display text-2xl text-gray-900">{title}</p>
    {children && <p className="text-gray-500 mt-2 text-sm">{children}</p>}
    <Link to={to} className="inline-block mt-6 bg-gray-900 text-white px-6 py-3 rounded-full font-bold text-sm hover:bg-indigo-600">
      {action}
    </Link>
  </div>
);

export const Breadcrumbs = ({ items }) => (
  <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-sm text-gray-500 mb-5">
    <Link to="/" className="hover:text-indigo-600">Home</Link>
    {items.map((item) => (
      <React.Fragment key={item.label}>
        <ChevronRight size={14} className="text-gray-300" />
        {item.to ? (
          <Link to={item.to} className="hover:text-indigo-600">{item.label}</Link>
        ) : (
          <span className="text-gray-900 font-medium">{item.label}</span>
        )}
      </React.Fragment>
    ))}
  </nav>
);

export const QuantityStepper = ({ value, max = 10, onChange }) => (
  <div className="inline-flex items-center border border-gray-200 rounded-xl bg-white">
    <button type="button" aria-label="Decrease quantity" disabled={value <= 1} onClick={() => onChange(value - 1)} className="p-2.5 disabled:text-gray-300">
      <Minus size={14} />
    </button>
    <span className="w-8 text-center text-sm font-bold">{value}</span>
    <button type="button" aria-label="Increase quantity" disabled={value >= max} onClick={() => onChange(value + 1)} className="p-2.5 disabled:text-gray-300">
      <Plus size={14} />
    </button>
  </div>
);
