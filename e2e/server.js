// Starts the real API and the built front end, with Stripe and the AI model replaced
// by stand-ins, so the browser test needs no keys and takes no payments.
const path = require('path');
const server = (p) => require(path.join(__dirname, '../server', p));
const express = server('node_modules/express');
const { MongoClient } = server('node_modules/mongodb');
const { createApp } = server('app');
const { loadPricingConfig } = server('lib/pricing');
const { fakeStripe, fakeAi } = server('test/fakes');

const uri = process.env.MONGODB_URI;

(async () => {
  const client = new MongoClient(uri);
  await client.connect();
  const db = client.db('smartShop');
  for (const name of ['cart', 'users', 'orders', 'checkouts']) await db.collection(name).deleteMany({});

  const stripe = fakeStripe();
  const app = await createApp({
    client,
    db,
    stripe,
    // Names only, no IDs: the case where Iba used to show no product card.
    ai: fakeAi('You might like the Leather Biker Jacket.'),
    config: { jwtSecret: 'e2e', aiModel: 'test', pricing: loadPricingConfig({}) },
  });

  const api = express();
  api.post('/__pay/:id', (req, res) => {
    res.set('Access-Control-Allow-Origin', '*');
    stripe.pay(req.params.id);
    res.json({});
  });
  api.use(app);
  api.listen(5001);

  const build = path.join(__dirname, '../front-end/build');
  const web = express();
  web.use(express.static(build));
  web.get('*', (req, res) => res.sendFile(path.join(build, 'index.html')));
  web.listen(3000);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
