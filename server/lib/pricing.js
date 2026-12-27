const { ObjectId } = require("mongodb");
const { sizesFor } = require("./catalog");

const MAX_QTY = 10;

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// PROMO_CODES="WELCOME10:10,SPRING20:20" (code:percent). Empty means no codes.
function parsePromoCodes(raw = "") {
  const codes = {};
  for (const pair of raw.split(",")) {
    const [code, pct] = pair.split(":").map((s) => (s || "").trim());
    const percent = Number(pct);
    if (code && percent > 0 && percent < 100) codes[code.toUpperCase()] = percent;
  }
  return codes;
}

function loadPricingConfig(env = process.env) {
  return {
    freeShippingThreshold: 100,
    standardShipping: 8,
    expressShipping: 20,
    taxRate: Math.max(0, Number(env.TAX_RATE) || 0),
    promoCodes: parsePromoCodes(env.PROMO_CODES),
  };
}

// All money maths happens in integer cents.
async function priceCart(products, cartItems, { shippingMethod = "standard", promoCode } = {}, config) {
  if (!cartItems.length) throw new HttpError(400, "Your cart is empty");

  const lineItems = [];
  const wanted = new Map(); // productId -> quantity across all sizes
  let subtotalCents = 0;

  for (const item of cartItems) {
    const product = ObjectId.isValid(item.productId)
      ? await products.findOne({ _id: new ObjectId(item.productId) })
      : null;
    if (!product) throw new HttpError(400, "An item in your cart is no longer available. Please remove it.");
    if (!sizesFor(product).includes(item.size)) {
      throw new HttpError(400, `Please choose a size for ${product.name}`);
    }

    const quantity = item.quantity || 1;
    const total = (wanted.get(item.productId) || 0) + quantity;
    wanted.set(item.productId, total);
    if (product.stock < total) {
      throw new HttpError(
        409,
        product.stock > 0 ? `Only ${product.stock} of ${product.name} left in stock` : `${product.name} is out of stock`
      );
    }

    subtotalCents += Math.round(product.price * 100) * quantity;
    lineItems.push({
      productId: item.productId,
      name: product.name,
      price: product.price,
      image: product.image,
      size: item.size,
      quantity,
    });
  }

  const code = String(promoCode || "").trim().toUpperCase();
  if (code && !config.promoCodes[code]) throw new HttpError(400, "That promo code is not valid");
  const discountCents = code ? Math.round((subtotalCents * config.promoCodes[code]) / 100) : 0;

  const method = shippingMethod === "express" ? "express" : "standard";
  const shippingCents =
    method === "express"
      ? config.expressShipping * 100
      : subtotalCents >= config.freeShippingThreshold * 100
        ? 0
        : config.standardShipping * 100;

  const taxCents = Math.round((subtotalCents - discountCents) * config.taxRate);
  const totalCents = subtotalCents - discountCents + shippingCents + taxCents;

  return {
    lineItems,
    subtotal: subtotalCents / 100,
    discount: discountCents / 100,
    promoCode: code || null,
    shippingMethod: method,
    shippingCost: shippingCents / 100,
    tax: taxCents / 100,
    total: totalCents / 100,
    totalCents,
  };
}

module.exports = { priceCart, loadPricingConfig, HttpError, MAX_QTY };
