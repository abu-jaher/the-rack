import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import api, { errorMessage } from '../utils/api';
import { getUserEmail, clearSession } from '../utils/session';

const StoreContext = createContext(null);
export const useStore = () => useContext(StoreContext);

const read = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key)) || [];
  } catch (_) {
    return [];
  }
};
const write = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (_) {}
};

export const StoreProvider = ({ children }) => {
  const [userEmail, setUserEmail] = useState(getUserEmail());
  const [products, setProducts] = useState([]);
  const [productsState, setProductsState] = useState('loading');
  const [config, setConfig] = useState({ freeShippingThreshold: 100, standardShipping: 8, expressShipping: 20 });
  const [cart, setCart] = useState([]);
  const [cartLoading, setCartLoading] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [wishlist, setWishlist] = useState(() => read('wishlist'));
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  const notify = useCallback((text, type = 'success') => {
    clearTimeout(toastTimer.current);
    setToast({ text, type });
    toastTimer.current = setTimeout(() => setToast(null), 3500);
  }, []);

  const refreshProducts = useCallback(async () => {
    try {
      const res = await api.get('/products');
      setProducts(res.data);
      setProductsState('ready');
    } catch (_) {
      setProductsState('error');
    }
  }, []);

  const refreshCart = useCallback(async () => {
    try {
      const res = await api.get('/cart');
      setCart(res.data.filter((i) => i.productDetails));
    } catch (err) {
      console.error('Cart sync error:', err);
    } finally {
      setCartLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshProducts();
    api.get('/config').then((res) => setConfig(res.data)).catch(() => {});
  }, [refreshProducts]);

  useEffect(() => {
    refreshCart();
  }, [userEmail, refreshCart]);

  useEffect(() => {
    const expired = () => {
      setUserEmail('');
      notify('Your session expired. Please sign in again.', 'error');
    };
    window.addEventListener('session-expired', expired);
    return () => window.removeEventListener('session-expired', expired);
  }, [notify]);

  const logout = useCallback(() => {
    clearSession();
    setUserEmail('');
    setCart([]);
  }, []);

  const addToCart = useCallback(
    async (product, size, quantity = 1, { openDrawer = true } = {}) => {
      try {
        await api.post('/cart', { productId: product._id, size, quantity });
        await refreshCart();
        if (openDrawer) setDrawerOpen(true);
        else notify(`${product.name} added to your cart`);
        return true;
      } catch (err) {
        notify(errorMessage(err, 'Could not add that to your cart.'), 'error');
        return false;
      }
    },
    [refreshCart, notify]
  );

  const changeCartItem = useCallback(
    async (request) => {
      try {
        await request();
      } catch (err) {
        notify(errorMessage(err), 'error');
      }
      await refreshCart();
    },
    [refreshCart, notify]
  );

  const updateItem = useCallback((id, changes) => changeCartItem(() => api.patch(`/cart/${id}`, changes)), [changeCartItem]);
  const removeItem = useCallback((id) => changeCartItem(() => api.delete(`/cart/${id}`)), [changeCartItem]);

  const toggleWishlist = useCallback((id) => {
    setWishlist((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      write('wishlist', next);
      return next;
    });
  }, []);

  const value = useMemo(() => {
    const count = cart.reduce((sum, i) => sum + (i.quantity || 1), 0);
    const subtotal = cart.reduce((sum, i) => sum + i.productDetails.price * (i.quantity || 1), 0);
    return {
      userEmail, setUserEmail, logout,
      products, productsState, refreshProducts, config,
      cart, cartLoading, count, subtotal, refreshCart, addToCart, updateItem, removeItem,
      drawerOpen, setDrawerOpen,
      wishlist, toggleWishlist,
      toast, notify,
    };
  }, [userEmail, logout, products, productsState, refreshProducts, config, cart, cartLoading, refreshCart,
      addToCart, updateItem, removeItem, drawerOpen, wishlist, toggleWishlist, toast, notify]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
};
