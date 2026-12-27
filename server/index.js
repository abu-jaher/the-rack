require("dotenv").config();
const crypto = require("crypto");
const { MongoClient } = require("mongodb");
const OpenAI = require("openai");
const Stripe = require("stripe");
const { createApp } = require("./app");
const { loadPricingConfig } = require("./lib/pricing");

const port = process.env.PORT || 5001;

const uri =
  process.env.MONGODB_URI ||
  `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.sdgvpqs.mongodb.net/smartShop?retryWrites=true&w=majority&appName=Cluster0`;

let jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret) {
  jwtSecret = crypto.randomBytes(48).toString("hex");
  console.warn("JWT_SECRET is not set: using a temporary one. Users will be signed out on every restart.");
}

async function main() {
  const client = new MongoClient(uri);
  await client.connect();

  const app = await createApp({
    client,
    db: client.db("smartShop"),
    stripe: process.env.STRIPE_SECRET_KEY ? Stripe(process.env.STRIPE_SECRET_KEY) : null,
    ai: process.env.DEEPSEEK_API_KEY
      ? new OpenAI({
          baseURL: process.env.DEEPSEEK_BASE_URL || "https://api.deepseek.com",
          apiKey: process.env.DEEPSEEK_API_KEY,
        })
      : null,
    config: {
      jwtSecret,
      pricing: loadPricingConfig(),
      aiModel: process.env.DEEPSEEK_MODEL || "deepseek-flash",
      clientUrls: (process.env.CLIENT_URL || "").split(",").map((s) => s.trim()).filter(Boolean),
      stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET,
    },
  });

  // Listen only once the routes exist, so cold starts never return 404s.
  app.listen(port, () => console.log(`The Rack server listening on port ${port}`));
}

main().catch((err) => {
  console.error("Startup failed:", err);
  process.exit(1);
});
