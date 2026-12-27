const express = require("express");
const cors = require("cors");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { ObjectId } = require("mongodb");

const { sizesFor, serializeProduct } = require("./lib/catalog");
const { priceCart, HttpError, MAX_QTY } = require("./lib/pricing");
const { askIba } = require("./lib/chat");
const rateLimit = require("./lib/rateLimit");

const JWT_EXPIRY = "30d";
const COUNTRIES = ["US", "CA", "GB", "DE", "FR", "AT", "AU", "JP"];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function cleanAddress(input = {}) {
  const out = {};
  for (const key of ["fullName", "line1", "line2", "city", "state", "postalCode", "country", "phone"]) {
    out[key] = String(input[key] || "").trim().slice(0, 120);
  }
  for (const key of ["fullName", "line1", "city", "state", "postalCode"]) {
    if (!out[key]) throw new HttpError(400, "Shipping address is incomplete");
  }
  if (!COUNTRIES.includes(out.country)) throw new HttpError(400, "Please choose a country");
  return out;
}

async function createApp({ db, client, stripe, ai, config }) {
  const { pricing, jwtSecret, aiModel, clientUrls = [], stripeWebhookSecret } = config;

  const products = db.collection("products");
  const cart = db.collection("cart");
  const users = db.collection("users");
  const orders = db.collection("orders");
  const checkouts = db.collection("checkouts"); // what was actually charged, per PaymentIntent

  await users.createIndex({ email: 1 }, { unique: true });
  await orders.createIndex({ userId: 1, createdAt: -1 });
  try {
    await orders.createIndex({ paymentIntentId: 1 }, { unique: true });
  } catch (err) {
    console.warn("Could not add unique paymentIntentId index (duplicate orders already exist?):", err.message);
  }

  const app = express();
  app.set("trust proxy", 1);
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || !clientUrls.length || /^http:\/\/localhost(:\d+)?$/.test(origin) || clientUrls.includes(origin)) {
          return callback(null, true);
        }
        callback(new Error(`Origin ${origin} not allowed by CORS`));
      },
      credentials: true,
    })
  );

  // Every handler can simply throw; this turns errors into JSON responses.
  const handle = (fn) => async (req, res) => {
    try {
      await fn(req, res);
    } catch (err) {
      if (!err.status) console.error(`${req.method} ${req.path}:`, err);
      res.status(err.status || 500).json({ error: err.status ? err.message : "Something went wrong. Please try again." });
    }
  };

  // Stripe needs the raw body, so this must come before express.json().
  app.post(
    "/webhooks/stripe",
    express.raw({ type: "application/json" }),
    handle(async (req, res) => {
      if (!stripe || !stripeWebhookSecret) throw new HttpError(503, "Webhook is not configured");
      let event;
      try {
        event = stripe.webhooks.constructEvent(req.body, req.headers["stripe-signature"], stripeWebhookSecret);
      } catch (_) {
        throw new HttpError(400, "Invalid signature");
      }
      if (event.type === "payment_intent.succeeded") {
        try {
          await finalizeOrder(event.data.object.id, null);
        } catch (err) {
          if (!err.status) throw err; // let Stripe retry unexpected failures
        }
      }
      res.json({ received: true });
    })
  );

  app.use(express.json({ limit: "100kb" }));

  /* ---------------- identity ---------------- */

  function identify(req) {
    const auth = req.headers.authorization;
    if (auth?.startsWith("Bearer ")) {
      try {
        const { email } = jwt.verify(auth.slice(7), jwtSecret);
        if (email) return { ownerId: email, isUser: true };
      } catch (_) {}
      throw new HttpError(401, "Your session has expired. Please sign in again.");
    }
    const guestId = req.query.guestId || req.body?.guestId;
    if (typeof guestId === "string" && /^guest_[\w-]{8,}$/.test(guestId)) {
      return { ownerId: guestId, isUser: false };
    }
    throw new HttpError(400, "Missing identity (token or guestId)");
  }

  function requireUser(req) {
    const owner = identify(req);
    if (!owner.isUser) throw new HttpError(401, "Authentication required");
    return owner;
  }

  const findProduct = async (id) => {
    if (!ObjectId.isValid(id)) throw new HttpError(400, "Invalid product ID");
    const product = await products.findOne({ _id: new ObjectId(id) });
    if (!product) throw new HttpError(404, "Product not found");
    return product;
  };

  /* ---------------- catalog ---------------- */

  app.get("/", (req, res) => res.send("The Rack AI Server is running"));

  app.get("/config", (req, res) =>
    res.json({
      freeShippingThreshold: pricing.freeShippingThreshold,
      standardShipping: pricing.standardShipping,
      expressShipping: pricing.expressShipping,
      promoEnabled: Object.keys(pricing.promoCodes).length > 0,
      paymentsEnabled: Boolean(stripe),
    })
  );

  app.get(
    "/products",
    handle(async (req, res) => {
      const { category, gender, limit } = req.query;
      const query = {};
      if (category) query.category = { $regex: `^${escapeRegex(category)}$`, $options: "i" };
      if (gender) query.gender = gender === "unisex" ? "unisex" : { $in: [String(gender), "unisex"] };
      let cursor = products.find(query);
      const n = parseInt(limit, 10);
      if (n > 0) cursor = cursor.limit(n);
      res.json((await cursor.toArray()).map(serializeProduct));
    })
  );

  app.get("/products/:id", handle(async (req, res) => res.json(serializeProduct(await findProduct(req.params.id)))));

  app.get(
    "/categories",
    handle(async (req, res) => {
      const result = await products
        .aggregate([
          { $group: { _id: "$category", count: { $sum: 1 }, coverImage: { $first: "$image" } } },
          { $sort: { _id: 1 } },
        ])
        .toArray();
      res.json(result.map((c) => ({ name: c._id, count: c.count, coverImage: c.coverImage })));
    })
  );

  /* ---------------- accounts ---------------- */

  const authLimit = rateLimit({ windowMs: 15 * 60 * 1000, max: 30 });
  const sign = (email, userId) => jwt.sign({ email, userId }, jwtSecret, { expiresIn: JWT_EXPIRY });

  app.post(
    "/users/register",
    authLimit,
    handle(async (req, res) => {
      const email = String(req.body.email || "").trim().toLowerCase();
      const password = String(req.body.password || "");
      if (!EMAIL.test(email)) throw new HttpError(400, "A valid email is required");
      if (password.length < 6) throw new HttpError(400, "Password must be at least 6 characters");
      if (await users.findOne({ email })) throw new HttpError(409, "An account with this email already exists");
      const passwordHash = await bcrypt.hash(password, 10);
      const { insertedId } = await users.insertOne({ email, passwordHash, createdAt: new Date() });
      res.json({ user: { email }, token: sign(email, insertedId.toString()) });
    })
  );

  app.post(
    "/users/login",
    authLimit,
    handle(async (req, res) => {
      const email = String(req.body.email || "").trim().toLowerCase();
      const user = await users.findOne({ email });
      const ok = user && (await bcrypt.compare(String(req.body.password || ""), user.passwordHash));
      if (!ok) throw new HttpError(401, "Invalid email or password");
      res.json({ user: { email }, token: sign(email, user._id.toString()) });
    })
  );

  app.get("/users/me", handle(async (req, res) => res.json({ user: { email: requireUser(req).ownerId } })));

  /* ---------------- cart ---------------- */

  const quantityOf = (value) => {
    const n = Number(value);
    if (!Number.isInteger(n) || n < 1 || n > MAX_QTY) throw new HttpError(400, `Quantity must be between 1 and ${MAX_QTY}`);
    return n;
  };

  const checkStock = async (ownerId, product, quantity, ignoreIds = []) => {
    const lines = await cart.find({ ownerId, productId: product._id.toString() }).toArray();
    const others = lines
      .filter((l) => !ignoreIds.some((id) => id.equals(l._id)))
      .reduce((sum, l) => sum + (l.quantity || 1), 0);
    if (others + quantity > product.stock) {
      throw new HttpError(409, product.stock > 0 ? `Only ${product.stock} left in stock` : "This item is out of stock");
    }
  };

  const ownItem = async (req) => {
    const owner = identify(req);
    if (!ObjectId.isValid(req.params.id)) throw new HttpError(400, "Invalid ID format");
    const item = await cart.findOne({ _id: new ObjectId(req.params.id) });
    if (!item) throw new HttpError(404, "Item not found");
    if (item.ownerId !== owner.ownerId) throw new HttpError(403, "Not your cart item");
    return item;
  };

  app.get(
    "/cart",
    handle(async (req, res) => {
      const { ownerId } = identify(req);
      const items = await cart.find({ ownerId }).sort({ addedAt: 1 }).toArray();
      res.json(
        await Promise.all(
          items.map(async (item) => {
            const product = ObjectId.isValid(item.productId)
              ? await products.findOne({ _id: new ObjectId(item.productId) })
              : null;
            return { ...item, productDetails: product && serializeProduct(product) };
          })
        )
      );
    })
  );

  app.post(
    "/cart",
    handle(async (req, res) => {
      const { ownerId } = identify(req);
      const product = await findProduct(req.body.productId);
      const productId = product._id.toString();
      const size = String(req.body.size || "");
      if (!sizesFor(product).includes(size)) throw new HttpError(400, "Please choose a size");
      const quantity = quantityOf(req.body.quantity ?? 1);

      const existing = await cart.findOne({ ownerId, productId, size });
      const total = (existing?.quantity || 0) + quantity;
      if (total > MAX_QTY) throw new HttpError(400, `You can buy up to ${MAX_QTY} of one item`);
      await checkStock(ownerId, product, total, existing ? [existing._id] : []);

      if (existing) await cart.updateOne({ _id: existing._id }, { $set: { quantity: total } });
      else await cart.insertOne({ ownerId, productId, size, quantity, addedAt: new Date() });
      res.json({ ok: true });
    })
  );

  app.patch(
    "/cart/:id",
    handle(async (req, res) => {
      const item = await ownItem(req);
      const product = await findProduct(item.productId);
      let quantity = quantityOf(req.body.quantity ?? item.quantity ?? 1);
      const size = req.body.size !== undefined ? String(req.body.size) : item.size;
      if (req.body.size !== undefined && !sizesFor(product).includes(size)) throw new HttpError(400, "Invalid size");

      // Changing to a size already in the cart combines the two lines.
      const twin = size && (await cart.findOne({ ownerId: item.ownerId, productId: item.productId, size, _id: { $ne: item._id } }));
      if (twin) quantity = Math.min(MAX_QTY, quantity + (twin.quantity || 1));
      const isIncrease = quantity > (item.quantity || 1) + (twin?.quantity || 0);
      if (isIncrease) await checkStock(item.ownerId, product, quantity, twin ? [item._id, twin._id] : [item._id]);

      if (twin) await cart.deleteOne({ _id: twin._id });
      await cart.updateOne({ _id: item._id }, { $set: { quantity, ...(size ? { size } : {}) } });
      res.json({ ok: true });
    })
  );

  app.delete(
    "/cart/:id",
    handle(async (req, res) => {
      const item = await ownItem(req);
      await cart.deleteOne({ _id: item._id });
      res.json({ ok: true });
    })
  );

  app.post(
    "/cart/merge",
    handle(async (req, res) => {
      const { ownerId: email } = requireUser(req);
      const { guestId } = req.body;
      if (typeof guestId !== "string" || !guestId.startsWith("guest_")) throw new HttpError(400, "Valid guestId required");

      const guestItems = await cart.find({ ownerId: guestId }).toArray();
      for (const item of guestItems) {
        const existing = await cart.findOne({ ownerId: email, productId: item.productId, size: item.size ?? null });
        if (existing) {
          const quantity = Math.min(MAX_QTY, (existing.quantity || 1) + (item.quantity || 1));
          await cart.updateOne({ _id: existing._id }, { $set: { quantity } });
          await cart.deleteOne({ _id: item._id });
        } else {
          await cart.updateOne({ _id: item._id }, { $set: { ownerId: email } });
        }
      }
      // Orders placed as a guest from this browser move into the account too.
      await orders.updateMany({ userId: guestId }, { $set: { userId: email } });
      res.json({ merged: guestItems.length });
    })
  );

  /* ---------------- checkout + orders ---------------- */

  app.post(
    "/checkout/quote",
    handle(async (req, res) => {
      const { ownerId } = identify(req);
      const items = await cart.find({ ownerId }).toArray();
      const { totalCents, ...totals } = await priceCart(products, items, req.body, pricing);
      res.json(totals);
    })
  );

  app.post(
    "/checkout/create-payment-intent",
    handle(async (req, res) => {
      if (!stripe) throw new HttpError(503, "Payments are not configured. Set STRIPE_SECRET_KEY.");
      const owner = identify(req);
      const email = owner.isUser ? owner.ownerId : String(req.body.email || "").trim().toLowerCase();
      if (!EMAIL.test(email)) throw new HttpError(400, "A valid email is required");
      const shippingAddress = cleanAddress(req.body.shippingAddress);

      const items = await cart.find({ ownerId: owner.ownerId }).toArray();
      const { totalCents, ...totals } = await priceCart(products, items, req.body, pricing);

      const intent = await stripe.paymentIntents.create({
        amount: totalCents,
        currency: "usd",
        automatic_payment_methods: { enabled: true },
        receipt_email: email,
        metadata: { ownerId: owner.ownerId, shippingMethod: totals.shippingMethod },
      });
      await checkouts.insertOne({
        _id: intent.id,
        ownerId: owner.ownerId,
        email,
        shippingAddress,
        totals,
        totalCents,
        status: "pending",
        createdAt: new Date(),
      });
      res.json({ clientSecret: intent.client_secret, paymentIntentId: intent.id, ...totals });
    })
  );

  // Turns a successful payment into an order exactly once. ownerId is null for the webhook.
  async function finalizeOrder(paymentIntentId, ownerId) {
    const assertOwner = (...allowed) => {
      if (ownerId && !allowed.includes(ownerId)) throw new HttpError(403, "This payment belongs to someone else");
    };
    const checkout = await checkouts.findOne({ _id: paymentIntentId });
    const existing = await orders.findOne({ paymentIntentId });
    if (existing) {
      assertOwner(existing.userId, checkout?.ownerId);
      return existing;
    }
    if (!checkout) throw new HttpError(404, "Checkout not found");
    assertOwner(checkout.ownerId);
    if (checkout.status === "refunded") throw new HttpError(409, checkout.reason);

    const intent = await stripe.paymentIntents.retrieve(paymentIntentId);
    if (intent.status !== "succeeded") throw new HttpError(400, "Payment was not completed");
    if (intent.amount !== checkout.totalCents) throw new HttpError(409, "Payment amount does not match this checkout");

    const { totals } = checkout;
    const order = {
      _id: new ObjectId(),
      userId: checkout.ownerId,
      email: checkout.email,
      items: totals.lineItems,
      subtotal: totals.subtotal,
      discount: totals.discount,
      promoCode: totals.promoCode,
      shippingCost: totals.shippingCost,
      tax: totals.tax,
      total: totals.total,
      shippingMethod: totals.shippingMethod,
      shippingAddress: checkout.shippingAddress,
      status: "paid",
      paymentIntentId,
      createdAt: new Date(),
    };

    const session = client.startSession();
    try {
      await session.withTransaction(async () => {
        const claim = await checkouts.updateOne(
          { _id: paymentIntentId, status: "pending" },
          { $set: { status: "completed" } },
          { session }
        );
        if (!claim.modifiedCount) throw new HttpError(409, "ALREADY_HANDLED");

        for (const item of totals.lineItems) {
          const updated = await products.updateOne(
            { _id: new ObjectId(item.productId), stock: { $gte: item.quantity } },
            { $inc: { stock: -item.quantity } },
            { session }
          );
          if (!updated.modifiedCount) throw new HttpError(409, `${item.name} is no longer in stock`);

          // Remove only what was bought; anything added since stays in the cart.
          const line = await cart.findOne(
            { ownerId: checkout.ownerId, productId: item.productId, size: item.size },
            { session }
          );
          if (!line) continue;
          if ((line.quantity || 1) <= item.quantity) await cart.deleteOne({ _id: line._id }, { session });
          else await cart.updateOne({ _id: line._id }, { $inc: { quantity: -item.quantity } }, { session });
        }
        await orders.insertOne(order, { session });
      });
      return order;
    } catch (err) {
      if (err.message === "ALREADY_HANDLED" || err.code === 11000) {
        const done = await orders.findOne({ paymentIntentId });
        if (done) return done;
      }
      if (err.status === 409 && err.message !== "ALREADY_HANDLED") {
        const reason = `${err.message}. Your payment has been refunded.`;
        await stripe.refunds.create({ payment_intent: paymentIntentId }, { idempotencyKey: `refund_${paymentIntentId}` });
        await checkouts.updateOne({ _id: paymentIntentId }, { $set: { status: "refunded", reason } });
        throw new HttpError(409, reason);
      }
      throw err;
    } finally {
      await session.endSession();
    }
  }

  app.post(
    "/orders",
    handle(async (req, res) => {
      if (!stripe) throw new HttpError(503, "Payments are not configured. Set STRIPE_SECRET_KEY.");
      const { ownerId } = identify(req);
      const { paymentIntentId } = req.body;
      if (typeof paymentIntentId !== "string") throw new HttpError(400, "paymentIntentId is required");
      const order = await finalizeOrder(paymentIntentId, ownerId);
      res.json({ orderId: order._id.toString(), status: order.status });
    })
  );

  app.get(
    "/orders",
    handle(async (req, res) => {
      const { ownerId } = requireUser(req);
      res.json(await orders.find({ userId: ownerId }).sort({ createdAt: -1 }).toArray());
    })
  );

  app.get(
    "/orders/:id",
    handle(async (req, res) => {
      const { ownerId } = identify(req);
      if (!ObjectId.isValid(req.params.id)) throw new HttpError(400, "Invalid order ID");
      const order = await orders.findOne({ _id: new ObjectId(req.params.id) });
      if (!order) throw new HttpError(404, "Order not found");
      if (order.userId !== ownerId) throw new HttpError(403, "Not your order");
      res.json(order);
    })
  );

  /* ---------------- Iba ---------------- */

  app.post(
    "/chat",
    rateLimit({ windowMs: 60 * 1000, max: 20 }),
    handle(async (req, res) => {
      if (!ai) throw new HttpError(503, "The stylist is not configured. Set DEEPSEEK_API_KEY.");
      const history = Array.isArray(req.body.history) ? req.body.history : [];
      if (!history.length && typeof req.body.message === "string") history.push({ role: "user", text: req.body.message });
      if (!history.length) throw new HttpError(400, "Message is required");
      const catalog = await products.find({}).toArray();
      res.json(await askIba(ai, aiModel, catalog, history));
    })
  );

  return app;
}

module.exports = { createApp };
