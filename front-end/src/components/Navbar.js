import React, { useState, useEffect, useRef } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ShoppingBag, Store, LogOut, User, Package, Search, Heart, Menu, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';

const LINKS = [
  { to: '/shop', label: 'Shop all' },
  { to: '/shop?gender=women', label: 'Women' },
  { to: '/shop?gender=men', label: 'Men' },
  { to: '/category/Outerwear', label: 'Outerwear' },
  { to: '/category/Dresses', label: 'Dresses' },
  { to: '/category/T-Shirts', label: 'T-Shirts' },
  { to: '/category/Pants', label: 'Pants' },
  { to: '/category/Shoes', label: 'Shoes' },
];

const Navbar = () => {
  const { userEmail, logout, count, wishlist, setDrawerOpen } = useStore();
  const [menuOpen, setMenuOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const [term, setTerm] = useState('');
  const userRef = useRef(null);
  const navigate = useNavigate();
  const { pathname, search } = useLocation();

  useEffect(() => {
    setMenuOpen(false);
    setUserOpen(false);
  }, [pathname, search]);

  useEffect(() => {
    const outside = (e) => userRef.current && !userRef.current.contains(e.target) && setUserOpen(false);
    document.addEventListener('mousedown', outside);
    return () => document.removeEventListener('mousedown', outside);
  }, []);

  const submit = (e) => {
    e.preventDefault();
    navigate(term.trim() ? `/shop?q=${encodeURIComponent(term.trim())}` : '/shop');
    setTerm('');
    setMenuOpen(false);
  };

  const searchForm = (
    <form onSubmit={submit} role="search" className="flex items-center gap-2 bg-gray-100 rounded-full px-4 py-2 w-full">
      <Search size={16} className="text-gray-400" />
      <input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search products" aria-label="Search products" className="bg-transparent outline-none text-sm w-full" />
    </form>
  );

  return (
    <header className="bg-white border-b sticky top-0 z-50">
      <p className="bg-gray-900 text-white text-center text-xs py-1.5">Free standard shipping on orders over $100</p>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3 h-16">
          <button className="lg:hidden p-1" onClick={() => setMenuOpen((v) => !v)} aria-label="Menu" aria-expanded={menuOpen}>
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
          <Link to="/" className="flex items-center gap-2 flex-shrink-0">
            <span className="bg-indigo-600 p-1.5 rounded-lg"><Store className="text-white w-5 h-5" /></span>
            <span className="text-xl font-bold tracking-tight">The<span className="text-indigo-600">Rack</span></span>
          </Link>
          <div className="hidden md:block max-w-md mx-auto flex-grow">{searchForm}</div>

          <div className="flex items-center gap-1 ml-auto md:ml-0">
            {userEmail ? (
              <div className="relative" ref={userRef}>
                <button onClick={() => setUserOpen((v) => !v)} aria-label="Account" className="p-2 text-indigo-600"><User size={22} /></button>
                {userOpen && (
                  <div className="absolute right-0 top-full mt-2 w-56 bg-white rounded-2xl shadow-xl border py-2 text-sm">
                    <p className="px-4 py-2 text-xs text-gray-500 truncate">{userEmail}</p>
                    <Link to="/orders" className="flex items-center gap-3 px-4 py-2.5 hover:bg-gray-50"><Package size={15} /> My orders</Link>
                    <button onClick={() => { logout(); setUserOpen(false); navigate('/'); }} className="w-full flex items-center gap-3 px-4 py-2.5 text-red-600 hover:bg-red-50">
                      <LogOut size={15} /> Sign out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button onClick={() => window.dispatchEvent(new Event('open-auth'))} aria-label="Sign in" className="p-2 text-gray-700"><User size={22} /></button>
            )}
            <Link to="/wishlist" aria-label="Wishlist" className="relative p-2 text-gray-700">
              <Heart size={22} />
              {wishlist.length > 0 && <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full" />}
            </Link>
            <button onClick={() => setDrawerOpen(true)} aria-label={`Cart, ${count} items`} className="relative p-2 text-gray-700">
              <ShoppingBag size={22} />
              {count > 0 && <span className="absolute top-0 right-0 bg-indigo-600 text-white text-[10px] font-bold rounded-full h-5 min-w-[1.25rem] px-1 flex items-center justify-center">{count}</span>}
            </button>
          </div>
        </div>

        <div className="md:hidden pb-3">{searchForm}</div>

        <nav className={`${menuOpen ? 'flex flex-col pb-3' : 'hidden'} lg:flex lg:flex-row lg:justify-center lg:gap-8 text-sm font-semibold text-gray-600`}>
          {LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} className={`py-2 lg:py-3 hover:text-indigo-600 ${pathname + search === l.to ? 'text-indigo-600' : ''}`}>
              {l.label}
            </NavLink>
          ))}
        </nav>
      </div>
    </header>
  );
};

export default Navbar;
