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

Stripe and the AI model are replaced by stand-ins in tests.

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

## Demo

https://the-rack-rosy.vercel.app/ runs Stripe in test mode. Use card `4242 4242 4242 4242`,
any future date and any CVC.
