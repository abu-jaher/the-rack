import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquare, Send, X, Bot, ShoppingBag, ChevronRight, Check } from 'lucide-react';
import api, { errorMessage } from '../utils/api';
import { useStore } from '../context/StoreContext';
import { money } from '../utils/format';

const SUGGESTION_CHIPS = ['Show me dresses under $50', 'I need a warm jacket', 'Running shoes in black', 'Help me build an outfit'];

export const ChatProductCard = ({ product, onOpen }) => {
  const { addToCart } = useStore();
  const [size, setSize] = useState('');
  const [status, setStatus] = useState('idle'); // idle | needSize | adding | added
  const soldOut = product.stock <= 0;

  const add = async () => {
    if (!size) return setStatus('needSize');
    setStatus('adding');
    const ok = await addToCart(product, size, 1, { openDrawer: false });
    setStatus(ok ? 'added' : 'idle');
  };

  return (
    <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm">
      <div className="flex gap-3 p-3">
        <Link to={`/product/${product._id}`} onClick={onOpen} className="flex-shrink-0">
          <img src={product.image} alt={product.name} className="w-24 h-28 object-cover rounded-xl bg-gray-100" />
        </Link>
        <div className="min-w-0 flex-grow">
          <Link to={`/product/${product._id}`} onClick={onOpen} className="font-bold text-sm leading-snug hover:text-indigo-600">{product.name}</Link>
          <p className="text-xs text-gray-500 mt-0.5">{product.color}</p>
          <p className="font-extrabold text-sm mt-1">{money(product.price)}</p>
          <select
            value={size}
            onChange={(e) => { setSize(e.target.value); setStatus('idle'); }}
            aria-label={`Size for ${product.name}`}
            disabled={soldOut}
            className={`mt-2 w-full text-xs border rounded-lg px-2 py-1.5 bg-white ${status === 'needSize' ? 'border-red-400' : 'border-gray-200'}`}
          >
            <option value="">Select size</option>
            {product.sizes.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
      </div>
      <button
        onClick={add}
        disabled={soldOut || status === 'adding'}
        className={`w-full flex items-center justify-center gap-2 text-white text-xs font-bold py-2.5 disabled:bg-gray-300 ${status === 'added' ? 'bg-green-600' : 'bg-indigo-600 hover:bg-indigo-700'}`}
      >
        {status === 'added' ? <><Check size={14} /> Added. Add another?</> : <><ShoppingBag size={14} /> {soldOut ? 'Sold out' : status === 'needSize' ? 'Pick a size first' : status === 'adding' ? 'Adding...' : 'Add to cart'}</>}
      </button>
    </div>
  );
};

const AIChat = () => {
  const { addToCart } = useStore();
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef(null);

  useEffect(() => {
    const handler = () => setIsOpen(true);
    window.addEventListener('open-ai-chat', handler);
    return () => window.removeEventListener('open-ai-chat', handler);
  }, []);

  // Show the start of a new reply, not the bottom of its last card.
  useEffect(() => {
    const box = scrollRef.current;
    if (!box) return;
    const last = box.querySelector('[data-last="true"]');
    box.scrollTop = last && !loading ? last.offsetTop - box.offsetTop - 12 : box.scrollHeight;
  }, [messages, loading, isOpen]);

  const sendMessage = async (text) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;
    const next = [...messages, { role: 'user', text: trimmed }];
    setMessages(next);
    setInput('');
    setLoading(true);
    try {
      const { data } = await api.post('/chat', {
        history: next.filter((m) => !m.failed).map((m) => ({ role: m.role, text: m.text, productIds: m.products?.map((p) => p._id) })),
      });
      setMessages((prev) => [...prev, { role: 'bot', text: data.reply, products: data.products, category: data.category }]);
      // Items the shopper asked for with a size go straight in; without one, the card asks.
      for (const item of data.addToCart || []) {
        const product = data.products.find((p) => p._id === item.productId);
        if (product && item.size && (await addToCart(product, item.size, 1, { openDrawer: false }))) {
          setMessages((prev) => [...prev, { role: 'bot', text: `Added ${product.name} (size ${item.size}) to your cart.` }]);
        }
      }
    } catch (err) {
      setMessages((prev) => [...prev, { role: 'bot', failed: true, text: errorMessage(err, "I'm having trouble connecting. Please try again in a moment.") }]);
    } finally {
      setLoading(false);
    }
  };

  const closeOnMobile = () => window.innerWidth < 640 && setIsOpen(false);

  if (!isOpen) {
    return (
      <button onClick={() => setIsOpen(true)} className="fixed bottom-4 right-4 z-[900] bg-indigo-600 text-white px-5 py-4 rounded-full shadow-xl flex items-center gap-2">
        <MessageSquare size={20} />
        <span className="font-bold text-sm">Ask Iba</span>
      </button>
    );
  }

  return (
    <div className="fixed inset-x-2 bottom-2 sm:inset-x-auto sm:right-4 sm:bottom-4 z-[900] sm:w-[390px] h-[min(620px,calc(100vh-1rem))] bg-white shadow-2xl rounded-[28px] border border-gray-100 flex flex-col overflow-hidden">
      <div className="bg-indigo-600 px-5 py-4 text-white flex justify-between items-center shrink-0">
        <div className="flex items-center gap-3">
          <span className="bg-white/20 p-2 rounded-full"><Bot size={18} /></span>
          <div className="leading-tight">
            <p className="font-bold text-sm">Iba</p>
            <p className="text-[10px] text-white/70">Your stylist</p>
          </div>
        </div>
        <button onClick={() => setIsOpen(false)} aria-label="Close chat" className="p-1"><X size={20} /></button>
      </div>

      <div ref={scrollRef} className="relative flex-grow px-4 py-5 overflow-y-auto bg-gray-50">
        <div className="mb-4">
          <p className="font-display text-2xl">Hi, I&apos;m <em className="italic font-light text-indigo-600">Iba</em>.</p>
          <p className="text-sm text-gray-600 mt-2">I&apos;ll help you find pieces you&apos;ll love. What are you looking for today?</p>
          {messages.length === 0 && (
            <div className="mt-4 space-y-2">
              {SUGGESTION_CHIPS.map((chip) => (
                <button key={chip} onClick={() => sendMessage(chip)} className="w-full text-left px-4 py-2.5 bg-white border border-gray-200 rounded-2xl text-sm font-medium hover:bg-indigo-50">{chip}</button>
              ))}
            </div>
          )}
        </div>

        {messages.map((m, i) => (
          <div key={i} data-last={i === messages.length - 1} className="mb-3">
            <div className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <p className={`max-w-[88%] p-3 text-sm shadow-sm whitespace-pre-wrap rounded-2xl ${m.role === 'user' ? 'bg-indigo-600 text-white rounded-tr-none' : 'bg-white border border-gray-100 rounded-tl-none'}`}>{m.text}</p>
            </div>
            {m.products?.length > 0 && (
              <div className="mt-2 space-y-2">
                {m.products.map((p) => <ChatProductCard key={p._id} product={p} onOpen={closeOnMobile} />)}
              </div>
            )}
            {m.category && (
              <Link to={`/category/${encodeURIComponent(m.category)}`} onClick={closeOnMobile} className="mt-2 flex items-center justify-between p-3 bg-indigo-50 border border-indigo-100 rounded-2xl text-indigo-700 font-bold text-xs">
                Browse all {m.category} <ChevronRight size={16} />
              </Link>
            )}
          </div>
        ))}
        {loading && <p className="text-sm text-gray-400 animate-pulse">Iba is typing...</p>}
      </div>

      <form onSubmit={(e) => { e.preventDefault(); sendMessage(input); }} className="p-3 border-t shrink-0">
        <div className="flex items-center gap-2 bg-gray-100 rounded-2xl px-4 py-2">
          <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Message Iba..." aria-label="Message Iba" className="flex-grow bg-transparent outline-none text-sm py-1" />
          <button type="submit" disabled={!input.trim() || loading} aria-label="Send" className="text-indigo-600 disabled:text-gray-300"><Send size={18} /></button>
        </div>
      </form>
    </div>
  );
};

export default AIChat;
