const base = require('@playwright/test');
const { expect } = base;

const FAKE_STRIPE = `
window.Stripe = function () {
  let secret;
  const element = { mount(node) { (typeof node === 'string' ? document.querySelector(node) : node).textContent = 'Test card form'; }, on() {}, off() {}, destroy() {}, update() {} };
  return {
    elements(options) { secret = options.clientSecret; return { create: () => element, getElement: () => element, update() {}, on() {}, off() {} }; },
    createToken() {}, createPaymentMethod() {}, confirmCardPayment() {}, _registerWrapper() {}, registerAppInfo() {},
    async confirmPayment() {
      const id = secret.split('_secret')[0];
      await fetch('http://localhost:5001/__pay/' + id, { method: 'POST' });
      return { paymentIntent: { id, status: 'succeeded' } };
    },
  };
};`;

const PIXEL = '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="10"><rect width="8" height="10" fill="#999"/></svg>';

// Keeps the test off the internet, and fails it if the page throws.
const test = base.test.extend({
  page: async ({ page }, use) => {
    await page.route(
      (url) => url.hostname !== 'localhost',
      (route) => {
        const url = route.request().url();
        if (url.startsWith('https://js.stripe.com')) return route.fulfill({ contentType: 'application/javascript', body: FAKE_STRIPE });
        if (url.includes('images.unsplash.com')) return route.fulfill({ contentType: 'image/svg+xml', body: PIXEL });
        return route.abort();
      }
    );
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await use(page);
    expect(errors).toEqual([]);
  },
});

test('browse, choose a size and check out as a guest', async ({ page }) => {
  await page.goto('/shop');
  await expect(page.getByText('50 products')).toBeVisible();

  await page.getByRole('searchbox').or(page.getByLabel('Search products')).first().fill('leather jacket');
  await page.keyboard.press('Enter');
  await expect(page.getByText('1 product', { exact: true })).toBeVisible();
  await page.getByRole('heading', { name: 'Leather Biker Jacket' }).click();

  const addToCart = page.getByRole('button', { name: 'Add to cart' });
  await addToCart.click();
  await expect(page.getByText('Please choose a size.')).toBeVisible();
  await page.getByRole('button', { name: 'M', exact: true }).first().click();
  await addToCart.click();
  await expect(page.getByRole('dialog')).toContainText('Your cart (1)');
  await page.getByRole('dialog').getByRole('link', { name: 'Checkout' }).click();

  await page.getByLabel('Email', { exact: true }).fill('guest@example.com');
  for (const [label, value] of [['Full name', 'Jane Doe'], ['Address', '1 Main St'], ['City', 'Austin'], ['State / region', 'TX'], ['Postal code', '78701']]) {
    await page.getByLabel(label, { exact: true }).fill(value);
  }
  await page.getByRole('button', { name: 'Continue to delivery' }).click();
  await page.getByText('Express delivery').click();
  await page.getByRole('button', { name: 'Continue to payment' }).click();
  // $150 jacket + $20 express
  await page.getByRole('button', { name: 'Pay $170.00' }).click();

  await expect(page).toHaveURL(/order-confirmation/);
  await expect(page.getByText('Total paid')).toBeVisible();
});

test('add a product to the cart from the Iba chat', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Ask Iba' }).last().click();
  await page.getByLabel('Message Iba').fill('I need a jacket');
  await page.getByRole('button', { name: 'Send' }).click();

  await expect(page.getByRole('img', { name: 'Leather Biker Jacket' }).last()).toBeVisible();
  await page.getByLabel('Size for Leather Biker Jacket').selectOption('L');
  // The home page cards say "Quick add", so this is the chat card's button.
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await expect(page.getByRole('button', { name: 'Cart, 1 items' })).toBeVisible();
});
