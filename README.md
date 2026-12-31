# The Rack

An AI-assisted clothing store built with React, Node.js, MongoDB, Stripe and DeepSeek.

## Features

- Home page, product listing (search, filters, sort, pagination) and product detail pages
- Sizes, cart drawer, wishlist, recently viewed
- Guest or signed-in checkout in three steps: information, delivery, payment
- Order confirmation, order history and estimated delivery dates
- **Iba**, the AI stylist: product cards with image, size picker and Add to cart inside the chat

## Project structure

```
the-rack/
├── server/      Express API (app.js, lib/, test/)
└── front-end/   React app (Create React App + Tailwind)
```

## Local development

```bash
cd server
npm install
cp env.example .env        # fill in your keys
npm run seed               # first time only: REPLACES all products
npm run start-dev          # http://localhost:5001

cd ../front-end
npm install
cp env.example .env        # add your Stripe publishable key
npm start                  # http://localhost:3000
```

Orders use MongoDB transactions, so the database must be a replica set (Atlas is one).

## Tests

```bash
cd server
npm test                   # chat parsing tests
MONGODB_TEST_URI="mongodb://localhost:27017/?replicaSet=rs0" npm test   # plus API tests
```

Browser tests (Playwright) cover guest checkout and adding to cart from Iba's chat.
They need MongoDB running as a replica set, and they **replace all products** in that
database, so use a local one:

```bash
cd front-end && npm install && REACT_APP_API_BASE=http://localhost:5001 REACT_APP_STRIPE_PUBLISHABLE_KEY=pk_test_placeholder npm run build
cd ../e2e && npm install && npx playwright install chromium && npm test
```

Stripe and the AI model are replaced by stand-ins in tests. GitHub Actions runs the
server tests, the build and the browser tests on every push.

## Environment variables

See `env.example` in each folder.

| Server | Purpose |
|---|---|
| `MONGODB_URI` | Atlas connection string |
| `JWT_SECRET` | Long random string |
| `STRIPE_SECRET_KEY` | `sk_test_...` |
| `STRIPE_WEBHOOK_SECRET` | Optional. Webhook for `payment_intent.succeeded` at `/webhooks/stripe` |
| `DEEPSEEK_API_KEY` | For Iba |
| `DEEPSEEK_MODEL` | Optional, default `deepseek-flash` |
| `CLIENT_URL` | Production front-end URL(s), comma-separated |
| `TAX_RATE`, `PROMO_CODES` | Optional, off by default |

| Front end | Purpose |
|---|---|
| `REACT_APP_API_BASE` | Server URL |
| `REACT_APP_STRIPE_PUBLISHABLE_KEY` | `pk_test_...` |

## Deployment

Front end on Vercel (root directory `front-end`), server on Render (root directory `server`).
Deploy both together: the cart API now requires a size.

## Demo and test checkout

Live site: https://the-rack-rosy.vercel.app/

Checkout is a **dummy checkout**: Stripe runs with test keys, so no real money is charged.
Do not enter a real card.

| Field | What to enter |
|---|---|
| Card number | `4242 4242 4242 4242` |
| Expiry date | Any future date, for example `12/34` |
| CVC | Any 3 digits, for example `123` |
| Postal/ZIP code (if asked) | Any valid format, for example `12345` |

1. Add a product to your cart, from the store or from Iba's chat.
2. Go to **Checkout** and enter an email and shipping address (no account needed).
3. Choose standard or express delivery.
4. Pay with the test card above to see the order confirmation.

The server may take about 30 seconds to wake up on the first visit.
