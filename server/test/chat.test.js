const test = require("node:test");
const assert = require("node:assert");
const { ObjectId } = require("mongodb");
const { parseModelOutput } = require("../lib/chat");

const make = (name, category = "Outerwear") => ({ _id: new ObjectId(), name, category, price: 10, stock: 5, image: "x.jpg" });
const jacket = make("Leather Biker Jacket");
const tee = make("Black V-Neck Shirt", "T-Shirts");
const catalog = [jacket, tee];
const names = (r) => r.products.map((p) => p.name);

test("JSON reply returns full products with images and sizes", () => {
  const r = parseModelOutput(JSON.stringify({ reply: "Try this.", product_ids: [String(jacket._id)] }), catalog);
  assert.deepStrictEqual(names(r), [jacket.name]);
  assert.strictEqual(r.products[0].image, "x.jpg");
  assert.ok(r.products[0].sizes.includes("M"));
});

test("a product only mentioned by name still gets a card (the reported bug)", () => {
  const r = parseModelOutput("I love the **Leather Biker Jacket** with the black v-neck shirt.", catalog);
  assert.deepStrictEqual(names(r), [jacket.name, tee.name]);
  assert.ok(!r.reply.includes("*"));
});

test("old style tags, including names inside them, are resolved and stripped", () => {
  const r = parseModelOutput(`Here: <SHOW_PRODUCT: ${jacket._id}> and [SHOW_PRODUCT: Black V-Neck Shirt] [SHOW_CATEGORY: t-shirts]`, catalog);
  assert.strictEqual(r.products.length, 2);
  assert.strictEqual(r.category, "T-Shirts");
  assert.ok(!r.reply.includes("SHOW_"));
});

test("unknown ids are ignored and add_to_cart without a size asks for one", () => {
  const r = parseModelOutput(
    "```json\n" + JSON.stringify({ reply: "Ok", product_ids: ["nope"], add_to_cart: [{ id: String(jacket._id), size: null }] }) + "\n```",
    catalog
  );
  assert.deepStrictEqual(r.addToCart, [{ productId: String(jacket._id), size: null }]);
});
