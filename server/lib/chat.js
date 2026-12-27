/*
 * Iba, the shopping stylist.
 *
 * The model is asked for JSON, and the SERVER turns product references into full
 * product objects. The browser never has to parse tags out of prose, so a product
 * card (image + Add to cart) no longer depends on the model formatting perfectly.
 */
const { sizesFor, serializeProduct } = require("./catalog");

const MAX_CARDS = 4;

function buildSystemPrompt(products) {
  const catalog = products.map((p) => ({
    id: p._id.toString(),
    name: p.name,
    category: p.category,
    gender: p.gender,
    color: p.color,
    price: p.price,
    description: p.description,
    stock: p.stock,
    sizes: sizesFor(p),
  }));
  const categories = [...new Set(products.map((p) => p.category))];

  return `
You are Iba, the friendly shopping stylist for The Rack, an online clothing store.

CATALOG (JSON):
${JSON.stringify(catalog)}

CATEGORIES: ${categories.join(", ")}

Always answer with ONE JSON object and nothing else:
{"reply": "what you say", "product_ids": [], "category": null, "add_to_cart": []}

- reply: plain conversational text, short sentences, no markdown, no emoji, no IDs.
- product_ids: the "id" of EVERY product you mention or recommend, at most ${MAX_CARDS}, in the order you mention them.
  The shopper sees each one as a card with its picture, price and Add to cart button, so do not repeat prices or descriptions.
- category: one category name if the shopper may want to browse more of it, otherwise null.
- add_to_cart: only when the shopper explicitly asks you to add something: [{"id": "...", "size": "M"}].
  Use "size": null if they have not said a size. Then ask them to pick one on the card.

Rules:
1. Interpret search words generously (sneakers/boots/heels -> Shoes; tee/hoodie/polo -> T-Shirts; coat/blazer -> Outerwear; jeans/shorts/leggings -> Pants; gown/frock -> Dresses). Match colour and description too.
2. If nothing matches exactly, say so honestly and offer the closest items.
3. Only use products from the catalog. Never invent products or IDs. Do not recommend items with stock 0.
4. gender is "men", "women" or "unisex". Unisex suits everyone. Ask about gender only when it would change the answer (for example "help me find an outfit"), ask once, and remember it.
`.trim();
}

function toModelMessages(history) {
  return history
    .slice(-20)
    .filter((m) => m && typeof m.text === "string")
    .map((m) =>
      m.role === "user"
        ? { role: "user", content: m.text.slice(0, 1000) }
        : {
            role: "assistant",
            content: JSON.stringify({
              reply: m.text.slice(0, 2000),
              product_ids: Array.isArray(m.productIds) ? m.productIds.slice(0, MAX_CARDS) : [],
              category: null,
              add_to_cart: [],
            }),
          }
    );
}

// Matches the old [SHOW_PRODUCT: x] tags and their common misspellings.
const TAG = /[[<{]\s*(SHOW_PRODUCT|PRODUCT|SHOW_CATEGORY|CATEGORY|ADD_TO_CART)\s*:\s*([^\]>}]+?)\s*[\]>}]/gi;

function parseModelOutput(raw, products) {
  const text = String(raw || "").trim().replace(/^```(?:json)?\s*|\s*```$/g, "");
  let data = null;
  try {
    data = JSON.parse(text);
  } catch (_) {
    const match = text.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        data = JSON.parse(match[0]);
      } catch (_) {}
    }
  }
  if (!data || typeof data !== "object") data = { reply: text };

  const byId = new Map(products.map((p) => [p._id.toString(), p]));
  const byName = new Map(products.map((p) => [p.name.toLowerCase(), p]));
  const find = (ref) => {
    const key = String(ref || "").trim();
    return byId.get(key) || byName.get(key.toLowerCase());
  };

  const picked = new Map();
  const pick = (ref) => {
    const p = find(ref);
    if (p) picked.set(p._id.toString(), p);
    return p;
  };

  const addToCart = [];
  const addRef = (ref, size) => {
    const p = pick(ref);
    if (!p) return;
    const id = p._id.toString();
    if (addToCart.some((a) => a.productId === id)) return;
    const wanted = String(size || "").toUpperCase();
    addToCart.push({ productId: id, size: sizesFor(p).includes(wanted) ? wanted : null });
  };

  let category = typeof data.category === "string" ? data.category : null;
  (Array.isArray(data.product_ids) ? data.product_ids : []).forEach(pick);
  (Array.isArray(data.add_to_cart) ? data.add_to_cart : []).forEach((a) => addRef(a?.id ?? a, a?.size));

  let reply = String(data.reply || "").replace(TAG, (_, tag, value) => {
    const kind = tag.toUpperCase();
    if (kind.includes("CATEGORY")) {
      category = value;
      return "";
    }
    if (kind === "ADD_TO_CART") {
      addRef(value);
      return "";
    }
    const p = pick(value);
    return p ? p.name : "";
  });

  // Safety net: a product named in the text always gets a card.
  let haystack = reply.toLowerCase();
  const mentioned = [];
  for (const p of [...products].sort((a, b) => b.name.length - a.name.length)) {
    const name = p.name.toLowerCase();
    const at = haystack.indexOf(name);
    if (at === -1) continue;
    mentioned.push([at, p]);
    haystack = haystack.split(name).join(" ".repeat(name.length));
  }
  mentioned.sort((a, b) => a[0] - b[0]).forEach(([, p]) => picked.set(p._id.toString(), p));

  const categories = [...new Set(products.map((p) => p.category))];
  category = categories.find((c) => c.toLowerCase() === String(category || "").trim().toLowerCase()) || null;

  reply = reply.replace(/\*\*/g, "").replace(/[ \t]{2,}/g, " ").trim();

  return {
    reply: reply || (picked.size ? "Here is what I found." : "Sorry, could you say that another way?"),
    products: [...picked.values()].slice(0, MAX_CARDS).map(serializeProduct),
    category,
    addToCart: addToCart.slice(0, MAX_CARDS),
  };
}

async function askIba(ai, model, products, history) {
  const request = {
    model,
    messages: [{ role: "system", content: buildSystemPrompt(products) }, ...toModelMessages(history)],
    temperature: 0.6,
    thinking: { type: "disabled" }, // quick replies for chat
  };
  let completion = await ai.chat.completions.create({ ...request, response_format: { type: "json_object" } });
  let content = completion.choices[0]?.message?.content;
  if (!content || !content.trim()) {
    // JSON mode can occasionally come back blank; retry once without it.
    completion = await ai.chat.completions.create(request);
    content = completion.choices[0]?.message?.content;
  }
  return parseModelOutput(content, products);
}

module.exports = { askIba, parseModelOutput };
