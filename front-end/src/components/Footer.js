import React from 'react';
import { Link } from 'react-router-dom';

const columns = [
  { title: 'Shop', links: [['All products', '/shop'], ['Women', '/shop?gender=women'], ['Men', '/shop?gender=men'], ['Shoes', '/category/Shoes']] },
  { title: 'Help', links: [['Shipping', '/help/shipping'], ['Returns', '/help/returns'], ['Payments', '/help/payments']] },
  { title: 'Account', links: [['My orders', '/orders'], ['Wishlist', '/wishlist'], ['Cart', '/cart']] },
];

const Footer = () => (
  <footer className="bg-gray-900 text-gray-400 mt-16">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 pb-28 grid grid-cols-2 md:grid-cols-4 gap-8 text-sm">
      <div className="col-span-2 md:col-span-1">
        <p className="text-white font-bold text-lg">TheRack</p>
        <p className="mt-2">Clothes worth wearing.</p>
      </div>
      {columns.map((col) => (
        <div key={col.title}>
          <p className="text-white font-bold mb-3">{col.title}</p>
          <ul className="space-y-2">
            {col.links.map(([label, to]) => <li key={to}><Link to={to} className="hover:text-white">{label}</Link></li>)}
          </ul>
        </div>
      ))}
    </div>
    <p className="border-t border-white/10 py-4 text-center text-xs">&copy; {new Date().getFullYear()} The Rack</p>
  </footer>
);

export default Footer;
