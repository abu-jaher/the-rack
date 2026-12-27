import React from 'react';
import { useParams } from 'react-router-dom';
import { Breadcrumbs } from '../components/Common';
import { useStore } from '../context/StoreContext';
import { money } from '../utils/format';
import NotFound from './NotFound';

const Info = () => {
  const { topic } = useParams();
  const { config } = useStore();
  const pages = {
    shipping: ['Shipping', `Standard delivery takes 5 to 7 business days and costs ${money(config.standardShipping)}, free on orders over $${config.freeShippingThreshold}. Express delivery takes 1 to 2 business days and costs ${money(config.expressShipping)}.`],
    returns: ['Returns', 'Returns are free within 30 days of delivery.'],
    payments: ['Payments', 'Payments are processed securely by Stripe. Your card details never reach our servers. This store runs in Stripe test mode, so no real money is taken.'],
  };
  if (!pages[topic]) return <NotFound />;
  const [title, body] = pages[topic];
  return (
    <div className="max-w-2xl mx-auto px-4 py-10">
      <Breadcrumbs items={[{ label: title }]} />
      <h1 className="font-display text-4xl mb-4">{title}</h1>
      <p className="text-gray-700 leading-relaxed">{body}</p>
    </div>
  );
};

export default Info;
