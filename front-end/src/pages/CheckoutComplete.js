import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import api, { errorMessage } from '../utils/api';
import { useStore } from '../context/StoreContext';
import { Spinner } from '../components/Common';

// Where every successful payment lands, including returns from bank verification.
const CheckoutComplete = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { refreshCart, refreshProducts } = useStore();
  const [error, setError] = useState('');
  const started = useRef(false);
  const paymentIntentId = params.get('payment_intent');

  const place = useCallback(async () => {
    setError('');
    if (params.get('redirect_status') === 'failed' || !paymentIntentId) {
      setError('Your payment was not completed. You have not been charged.');
      return;
    }
    try {
      const res = await api.post('/orders', { paymentIntentId });
      sessionStorage.removeItem('checkoutDraft');
      await refreshCart();
      refreshProducts();
      navigate(`/order-confirmation/${res.data.orderId}`, { replace: true });
    } catch (err) {
      setError(errorMessage(err, 'We could not confirm your order yet. Please try again; you will not be charged twice.'));
    }
  }, [paymentIntentId, params, navigate, refreshCart, refreshProducts]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    place();
  }, [place]);

  if (!error) return <Spinner />;
  return (
    <div className="max-w-md mx-auto text-center py-24 px-4">
      <p role="alert" className="text-red-700 mb-6">{error}</p>
      <div className="flex gap-3 justify-center">
        {paymentIntentId && <button onClick={place} className="bg-gray-900 text-white px-6 py-3 rounded-full font-bold text-sm">Try again</button>}
        <Link to="/cart" className="border px-6 py-3 rounded-full font-bold text-sm">Back to cart</Link>
      </div>
    </div>
  );
};

export default CheckoutComplete;
