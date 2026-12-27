// Needs a MongoDB replica set: MONGODB_TEST_URI=mongodb://localhost:27017/?replicaSet=rs0 npm test
const test = require("node:test");
const assert = require("node:assert");
const { MongoClient, ObjectId } = require("mongodb");
const { createApp } = require("../app");
const { loadPricingConfig } = require("../lib/pricing");
const { fakeStripe, fakeAi } = require("./fakes");

const uri = process.env.MONGODB_TEST_URI;

test("API", { skip: !uri && "set MONGODB_TEST_URI to run" }, async (t) => {
  const client = new MongoClient(uri);
  await client.connect();
  const db = client.db(`rack_test_${Date.now()}`);
  const jacket = { _id: new ObjectId(), name: "Leather Biker Jacket", category: "Outerwear", price: 150, stock: 3, image: "a" };
  const tee = { _id: new ObjectId(), name: "White Tee", category: "T-Shirts", price: 20, stock: 50, image: "b" };
  await db.collection("products").insertMany([jacket, tee]);

  const stripe = fakeStripe();
  const app = await createApp({
    client,
    db,
    stripe,
    ai: fakeAi("The Leather Biker Jacket would suit you."),
    config: { jwtSecret: "test", aiModel: "x", pricing: loadPricingConfig({ PROMO_CODES: "SAVE10:10" }) },
  });
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => {
    server.close();
    await db.dropDatabase();
    await client.close();
  });

  const call = async (method, path, body, token) => {
    const res = await fetch(base + path, {
      method,
      headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }) },
      body: body && JSON.stringify(body),
    });
    return { status: res.status, body: await res.json() };
  };
  const guestId = "guest_abcdef123456";
  const q = `?guestId=${guestId}`;
  const address = { fullName: "A B", line1: "1 St", city: "Austin", state: "TX", postalCode: "78701", country: "US" };
  const checkout = (extra) =>
    call("POST", "/checkout/create-payment-intent", { guestId, email: "a@b.co", shippingAddress: address, ...extra });

  await t.test("chat returns a product card", async () => {
    const r = await call("POST", "/chat", { message: "jacket" });
    assert.strictEqual(r.body.products[0].name, jacket.name);
  });

  await t.test("cart validates size, quantity and stock", async () => {
    const add = (extra) => call("POST", "/cart", { guestId, productId: String(jacket._id), size: "M", ...extra });
    assert.strictEqual((await add({ size: "" })).status, 400);
    assert.strictEqual((await add({ quantity: -5 })).status, 400);
    assert.strictEqual((await add({ quantity: 4 })).status, 409);
    assert.strictEqual((await add({})).status, 200);
    const [line] = (await call("GET", `/cart${q}`)).body;
    assert.strictEqual((await call("PATCH", `/cart/${line._id}${q}`, { quantity: -1 })).status, 400);
  });

  await t.test("express delivery and promo are charged correctly", async () => {
    const r = await checkout({ shippingMethod: "express", promoCode: "save10" });
    assert.strictEqual(r.body.total, 150 - 15 + 20);
    assert.strictEqual(stripe.intents.get(r.body.paymentIntentId).amount, 15500);
  });

  let orderId, paid;
  await t.test("guest order is created once, even if submitted twice at once", async () => {
    paid = (await checkout({})).body.paymentIntentId;
    const early = await call("POST", "/orders", { guestId, paymentIntentId: paid });
    assert.strictEqual(early.status, 400);
    stripe.pay(paid);
    const [a, b] = await Promise.all([1, 2].map(() => call("POST", "/orders", { guestId, paymentIntentId: paid })));
    assert.strictEqual(a.status, 200, JSON.stringify(a.body));
    assert.strictEqual(a.body.orderId, b.body.orderId);
    orderId = a.body.orderId;
    assert.strictEqual(await db.collection("orders").countDocuments(), 1);
    assert.strictEqual((await db.collection("products").findOne({ _id: jacket._id })).stock, 2);
    assert.strictEqual((await call("GET", `/cart${q}`)).body.length, 0);
    assert.strictEqual(stripe.refunds.list.length, 0);
  });

  await t.test("a used payment cannot buy a second order", async () => {
    await call("POST", "/cart", { guestId, productId: String(jacket._id), size: "M" });
    const again = await call("POST", "/orders", { guestId, paymentIntentId: paid });
    assert.strictEqual(again.body.orderId, orderId);
    assert.strictEqual(await db.collection("orders").countDocuments(), 1);
  });

  await t.test("orders are private and move to the account on sign up", async () => {
    assert.strictEqual((await call("GET", `/orders/${orderId}?guestId=guest_someoneelse99`)).status, 403);
    const { token } = (await call("POST", "/users/register", { email: "a@b.co", password: "secret1" })).body;
    await call("POST", "/cart/merge", { guestId }, token);
    assert.strictEqual((await call("GET", "/orders", undefined, token)).body.length, 1);
  });

  await t.test("sold out after payment refunds the shopper", async () => {
    await call("POST", "/cart", { guestId, productId: String(tee._id), size: "S" });
    await call("POST", "/cart", { guestId, productId: String(jacket._id), size: "L" });
    const before = (await call("GET", `/cart${q}`)).body.length;
    const id = (await checkout({})).body.paymentIntentId;
    stripe.pay(id);
    await db.collection("products").updateOne({ _id: jacket._id }, { $set: { stock: 0 } });
    const r = await call("POST", "/orders", { guestId, paymentIntentId: id });
    assert.strictEqual(r.status, 409);
    assert.match(r.body.error, /refunded/);
    assert.strictEqual(stripe.refunds.list.length, 1);
    assert.strictEqual((await db.collection("products").findOne({ _id: tee._id })).stock, 50);
    assert.strictEqual((await call("GET", `/cart${q}`)).body.length, before);
  });

  await t.test("product creation is no longer public", async () => {
    const res = await fetch(`${base}/products`, { method: "POST" });
    assert.strictEqual(res.status, 404);
  });
});
