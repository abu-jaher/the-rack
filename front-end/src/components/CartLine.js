import React from 'react';
import { Link } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { QuantityStepper } from './Common';
import { money } from '../utils/format';

const CartLine = ({ item, onNavigate }) => {
  const { updateItem, removeItem } = useStore();
  const product = item.productDetails;
  const quantity = item.quantity || 1;

  return (
    <div className="flex gap-4 py-4">
      <Link to={`/product/${product._id}`} onClick={onNavigate} className="flex-shrink-0">
        <img src={product.image} alt={product.name} className="w-20 h-24 object-cover rounded-xl bg-gray-100" />
      </Link>
      <div className="flex-grow min-w-0">
        <div className="flex justify-between gap-3">
          <Link to={`/product/${product._id}`} onClick={onNavigate} className="font-bold text-sm hover:text-indigo-600">{product.name}</Link>
          <p className="font-extrabold text-sm whitespace-nowrap">{money(product.price * quantity)}</p>
        </div>
        <p className="text-xs text-gray-500 mt-0.5">{product.color}</p>
        <label className="text-xs text-gray-500 flex items-center gap-1 mt-1">
          Size
          <select
            value={item.size || ''}
            onChange={(e) => updateItem(item._id, { size: e.target.value })}
            className={`border rounded-lg px-1.5 py-0.5 bg-white font-bold text-gray-900 ${item.size ? 'border-gray-200' : 'border-red-400'}`}
          >
            {!item.size && <option value="">Choose</option>}
            {product.sizes.map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
        <div className="flex items-center justify-between mt-2">
          <QuantityStepper value={quantity} max={Math.min(10, Math.max(quantity, product.stock))} onChange={(q) => updateItem(item._id, { quantity: q })} />
          <button onClick={() => removeItem(item._id)} aria-label={`Remove ${product.name}`} className="text-gray-400 hover:text-red-600 p-2">
            <Trash2 size={16} />
          </button>
        </div>
      </div>
    </div>
  );
};

export const FreeShippingBar = () => {
  const { subtotal, config } = useStore();
  const left = config.freeShippingThreshold - subtotal;
  return (
    <div>
      <p className="text-xs text-gray-600 mb-1.5">
        {left > 0 ? <>Add <b>{money(left)}</b> more for free standard shipping</> : <b>You have free standard shipping</b>}
      </p>
      <div className="h-1.5 bg-gray-200 rounded-full overflow-hidden">
        <div className="h-full bg-indigo-600" style={{ width: `${Math.min(100, (subtotal / config.freeShippingThreshold) * 100)}%` }} />
      </div>
    </div>
  );
};

export default CartLine;
