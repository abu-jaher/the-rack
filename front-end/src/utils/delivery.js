const addBusinessDays = (date, days) => {
  const d = new Date(date);
  while (days > 0) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() % 6 !== 0) days -= 1;
  }
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

export const estimate = (order) => {
  const [from, to] = order.shippingMethod === 'express' ? [1, 2] : [5, 7];
  return `${addBusinessDays(order.createdAt, from)} to ${addBusinessDays(order.createdAt, to)}`;
};
