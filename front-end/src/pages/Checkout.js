import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { loadStripe } from '@stripe/stripe-js';
import { Elements, PaymentElement, useStripe, useElements } from '@stripe/react-stripe-js';
import { Lock, Check, Loader, Store } from 'lucide-react';
import api, { errorMessage } from '../utils/api';
import { useStore } from '../context/StoreContext';
import { Spinner, EmptyState } from '../components/Common';
import { money } from '../utils/format';

// Initialised once. Without a key the rest of the shop must still work.
const stripeKey = process.env.REACT_APP_STRIPE_PUBLISHABLE_KEY;
const stripePromise = stripeKey ? loadStripe(stripeKey) : null;

const STEPS = ['Information', 'Delivery', 'Payment'];
const COUNTRIES = [['US', 'United States'], ['CA', 'Canada'], ['GB', 'United Kingdom'], ['DE', 'Germany'], ['FR', 'France'], ['AT', 'Austria'], ['AU', 'Australia'], ['JP', 'Japan']];
const EMPTY = { fullName: '', line1: '', line2: '', city: '', state: '', postalCode: '', country: 'US', phone: '' };
const FIELDS = [
  ['fullName', 'Full name', 'name', true, 2],
  ['line1', 'Address', 'address-line1', true, 2],
  ['line2', 'Apartment, suite, etc. (optional)', 'address-line2', false, 2],
  ['city', 'City', 'address-level2', true, 1],
  ['state', 'State / region', 'address-level1', true, 1],
  ['postalCode', 'Postal code', 'postal-code', true, 1],
  ['phone', 'Phone (optional)', 'tel', false, 1],
];
const input = 'w-full bg-white border border-gray-300 rounded-xl px-4 py-3 text-sm focus:border-gray-900 outline-none';
const button = 'w-full sm:w-auto bg-gray-900 text-white px-8 py-4 rounded-2xl font-bold hover:bg-indigo-600 disabled:bg-gray-400 flex items-center justify-center gap-2';

// Draft survives a refresh, for this tab only.
const loadDraft = () => {
  try {
    return JSON.parse(sessionStorage.getItem('checkoutDraft')) || {};
  } catch (_) {
    return {};
  }
};

const PaymentForm = ({ total, email, address }) => {
  const stripe = useStripe();
  const elements = useElements();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const pay = async (e) => {
    e.preventDefault();
    if (!stripe || !elements || busy) return;
    setBusy(true);
    setError('');
    // Cards needing extra verification come back to /checkout/complete.
    const { error: stripeError, paymentIntent } = await stripe.confirmPayment({
      elements,
      redirect: 'if_required',
      confirmParams: {
        return_url: `${window.location.origin}/checkout/complete`,
        receipt_email: email,
        shipping: { name: address.fullName, address: { line1: address.line1, line2: address.line2, city: address.city, state: address.state, postal_code: address.postalCode, country: address.country } },
      },
    });
    if (stripeError) {
      setError(stripeError.message || 'Payment failed.');
      setBusy(false);
      return;
    }
    navigate(`/checkout/complete?payment_intent=${paymentIntent.id}`, { replace: true });
  };

  return (
    <form onSubmit={pay}>
      <PaymentElement />
      {error && <p role="alert" className="mt-4 bg-red-50 text-red-700 text-sm rounded-xl p-3">{error}</p>}
      <button disabled={!stripe || busy} className={`${button} mt-6 sm:w-full`}>
        {busy ? <><Loader size={16} className="animate-spin" /> Processing...</> : <><Lock size={14} /> Pay {money(total)}</>}
      </button>
    </form>
  );
};

const Checkout = () => {
  const { userEmail, cart, cartLoading, config } = useStore();
  const draft = loadDraft();
  const [step, setStep] = useState(0);
  const [email, setEmail] = useState(draft.email || '');
  const [address, setAddress] = useState({ ...EMPTY, ...draft.address });
  const [method, setMethod] = useState('standard');
  const [promoInput, setPromoInput] = useState('');
  const [promo, setPromo] = useState('');
  const [quote, setQuote] = useState(null);
  const [payment, setPayment] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const contactEmail = userEmail || email;
  const cartKey = cart.map((i) => `${i._id}:${i.size}:${i.quantity}`).join('|');

  const getQuote = useCallback(async (shippingMethod, promoCode) => {
    const res = await api.post('/checkout/quote', { shippingMethod, promoCode });
    setQuote(res.data);
    setError('');
  }, []);

  useEffect(() => {
    if (!cartKey) return;
    getQuote(method, promo).catch((err) => setError(errorMessage(err)));
  }, [cartKey, method, promo, userEmail, getQuote]);

  // Anything that changes the price or owner makes an existing payment stale.
  useEffect(() => {
    setPayment(null);
    setStep((s) => Math.min(s, 1));
  }, [cartKey, method, promo, userEmail]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [step]);

  if (cartLoading) return <Spinner />;
  if (!cart.length) return <div className="max-w-xl mx-auto py-16 px-4"><EmptyState title="Your cart is empty" /></div>;

  const toDelivery = (e) => {
    e.preventDefault();
    try {
      sessionStorage.setItem('checkoutDraft', JSON.stringify({ email, address }));
    } catch (_) {}
    setStep(1);
  };

  const toPayment = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await api.post('/checkout/create-payment-intent', { email: contactEmail, shippingAddress: address, shippingMethod: method, promoCode: promo });
      setPayment(res.data);
      setQuote(res.data);
      setStep(2);
    } catch (err) {
      setError(errorMessage(err, 'Could not start payment.'));
    } finally {
      setBusy(false);
    }
  };

  const applyPromo = async (e) => {
    e.preventDefault();
    const code = promoInput.trim();
    if (!code) return;
    try {
      await getQuote(method, code);
      setPromo(code);
      setPromoInput('');
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const review = (label, value, target) => (
    <div className="flex gap-3 p-4 text-sm">
      <span className="w-16 text-gray-500 flex-shrink-0">{label}</span>
      <span className="flex-grow min-w-0 break-words">{value}</span>
      <button type="button" onClick={() => { setPayment(null); setStep(target); }} className="text-indigo-600 font-bold">Edit</button>
    </div>
  );
  const addressLine = [address.line1, address.line2, address.city, `${address.state} ${address.postalCode}`, address.country].filter(Boolean).join(', ');

  return (
    <div className="max-w-6xl mx-auto px-4 py-6">
      <header className="flex items-center justify-between border-b pb-4 mb-6">
        <Link to="/" className="flex items-center gap-2 font-bold text-lg"><Store size={20} className="text-indigo-600" /> TheRack</Link>
        <Link to="/cart" className="text-sm text-indigo-600 font-bold">Back to cart</Link>
      </header>

      <ol className="flex items-center gap-3 text-sm mb-8">
        {STEPS.map((name, i) => (
          <li key={name} aria-current={i === step ? 'step' : undefined} className={`flex items-center gap-2 ${i === step ? 'font-bold' : 'text-gray-400'}`}>
            <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${i <= step ? 'bg-gray-900 text-white' : 'bg-gray-200'}`}>{i < step ? <Check size={12} /> : i + 1}</span>
            {name}
          </li>
        ))}
      </ol>

      <div className="flex flex-col-reverse lg:grid lg:grid-cols-5 gap-10 items-start">
        <div className="lg:col-span-3 w-full">
          {step === 0 && (
            <form onSubmit={toDelivery} className="space-y-6">
              <section>
                <div className="flex justify-between items-baseline mb-3">
                  <h2 className="font-bold text-lg">Contact</h2>
                  {!userEmail && <button type="button" onClick={() => window.dispatchEvent(new Event('open-auth'))} className="text-sm text-indigo-600 font-bold">Have an account? Sign in</button>}
                </div>
                <input type="email" required autoComplete="email" aria-label="Email" placeholder="Email" value={contactEmail} disabled={Boolean(userEmail)} onChange={(e) => setEmail(e.target.value)} className={`${input} disabled:bg-gray-100`} />
                {!userEmail && <p className="text-xs text-gray-500 mt-2">No account needed. You can check out as a guest.</p>}
              </section>
              <section>
                <h2 className="font-bold text-lg mb-3">Shipping address</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="sm:col-span-2 text-xs font-bold text-gray-500">Country
                    <select autoComplete="country" value={address.country} onChange={(e) => setAddress({ ...address, country: e.target.value })} className={`${input} mt-1 text-gray-900 font-normal`}>
                      {COUNTRIES.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
                    </select>
                  </label>
                  {FIELDS.map(([key, label, autoComplete, required, span]) => (
                    <label key={key} className={`text-xs font-bold text-gray-500 ${span === 2 ? 'sm:col-span-2' : ''}`}>{label}
                      <input type={key === 'phone' ? 'tel' : 'text'} autoComplete={autoComplete} required={required} pattern={required ? '.*\\S.*' : undefined} maxLength={120} value={address[key]} onChange={(e) => setAddress({ ...address, [key]: e.target.value })} className={`${input} mt-1 text-gray-900 font-normal`} />
                    </label>
                  ))}
                </div>
              </section>
              <button className={button}>Continue to delivery</button>
            </form>
          )}

          {step === 1 && (
            <div className="space-y-6">
              <div className="border rounded-2xl bg-white divide-y">
                {review('Contact', contactEmail, 0)}
                {review('Ship to', `${address.fullName}, ${addressLine}`, 0)}
              </div>
              <fieldset className="space-y-3">
                <legend className="font-bold text-lg mb-3">Delivery method</legend>
                {[['standard', 'Standard delivery', '5 to 7 business days', quote && quote.subtotal >= config.freeShippingThreshold ? 0 : config.standardShipping],
                  ['express', 'Express delivery', '1 to 2 business days', config.expressShipping]].map(([value, title, time, cost]) => (
                  <label key={value} className={`flex items-center gap-3 p-4 rounded-2xl border bg-white cursor-pointer ${method === value ? 'border-gray-900 ring-1 ring-gray-900' : 'border-gray-200'}`}>
                    <input type="radio" name="delivery" checked={method === value} onChange={() => setMethod(value)} />
                    <span className="flex-grow"><b className="text-sm block">{title}</b><span className="text-xs text-gray-500">{time}</span></span>
                    <b className="text-sm">{cost === 0 ? 'Free' : money(cost)}</b>
                  </label>
                ))}
              </fieldset>
              {!stripeKey && <p className="text-sm text-red-600">Payments are not configured. Set REACT_APP_STRIPE_PUBLISHABLE_KEY.</p>}
              <button onClick={toPayment} disabled={busy || !stripeKey || !quote} className={button}>{busy ? <Loader size={16} className="animate-spin" /> : 'Continue to payment'}</button>
            </div>
          )}

          {step === 2 && payment && (
            <div className="space-y-6">
              <div className="border rounded-2xl bg-white divide-y">
                {review('Contact', contactEmail, 0)}
                {review('Ship to', `${address.fullName}, ${addressLine}`, 0)}
                {review('Method', payment.shippingMethod === 'express' ? 'Express delivery' : 'Standard delivery', 1)}
              </div>
              <section>
                <h2 className="font-bold text-lg mb-1">Payment</h2>
                <p className="text-xs text-gray-500 mb-4">Encrypted by Stripe. Test mode: card 4242 4242 4242 4242, any future date and any CVC.</p>
                <Elements key={payment.clientSecret} stripe={stripePromise} options={{ clientSecret: payment.clientSecret, appearance: { variables: { colorPrimary: '#111827', borderRadius: '12px' } } }}>
                  <PaymentForm total={payment.total} email={contactEmail} address={address} />
                </Elements>
              </section>
            </div>
          )}
          {error && <p role="alert" className="mt-4 bg-red-50 text-red-700 text-sm rounded-xl p-3">{error} <Link to="/cart" className="underline">Review cart</Link></p>}
        </div>

        <aside className="lg:col-span-2 w-full bg-white border rounded-3xl p-5 lg:sticky lg:top-6">
          <h2 className="font-bold mb-4">Order summary</h2>
          <ul className="space-y-3 max-h-72 overflow-y-auto pt-2">
            {cart.map((i) => (
              <li key={i._id} className="flex gap-3 items-center text-sm">
                <span className="relative">
                  <img src={i.productDetails.image} alt="" className="w-14 h-16 rounded-lg object-cover bg-gray-100" />
                  <span className="absolute -top-2 -right-2 bg-gray-700 text-white text-[10px] w-5 h-5 rounded-full flex items-center justify-center">{i.quantity || 1}</span>
                </span>
                <span className="flex-grow min-w-0"><b className="block truncate">{i.productDetails.name}</b><span className="text-xs text-gray-500">Size {i.size || 'not chosen'}</span></span>
                <b>{money(i.productDetails.price * (i.quantity || 1))}</b>
              </li>
            ))}
          </ul>
          {config.promoEnabled && (
            <div className="mt-4 border-t pt-4">
              {promo ? (
                <p className="text-sm flex justify-between"><span>Code <b>{promo.toUpperCase()}</b> applied</span><button onClick={() => setPromo('')} className="text-indigo-600 font-bold">Remove</button></p>
              ) : (
                <form onSubmit={applyPromo} className="flex gap-2">
                  <input value={promoInput} onChange={(e) => setPromoInput(e.target.value)} placeholder="Promo code" aria-label="Promo code" className={input} />
                  <button className="border rounded-xl px-4 font-bold text-sm">Apply</button>
                </form>
              )}
            </div>
          )}
          {quote && (
            <dl className="mt-4 border-t pt-4 space-y-2 text-sm">
              <div className="flex justify-between"><dt>Subtotal</dt><dd>{money(quote.subtotal)}</dd></div>
              {quote.discount > 0 && <div className="flex justify-between text-green-700"><dt>Discount</dt><dd>-{money(quote.discount)}</dd></div>}
              <div className="flex justify-between"><dt>Shipping</dt><dd>{quote.shippingCost === 0 ? 'Free' : money(quote.shippingCost)}</dd></div>
              {quote.tax > 0 && <div className="flex justify-between"><dt>Tax</dt><dd>{money(quote.tax)}</dd></div>}
              <div className="flex justify-between text-lg font-extrabold border-t pt-3"><dt>Total</dt><dd>{money(quote.total)}</dd></div>
            </dl>
          )}
        </aside>
      </div>
    </div>
  );
};

export default Checkout;
