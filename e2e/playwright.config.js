const { defineConfig } = require('@playwright/test');

process.env.MONGODB_URI ||= 'mongodb://127.0.0.1:27017/?replicaSet=rs0';

module.exports = defineConfig({
  testDir: './tests',
  workers: 1, // the tests share one database
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL: 'http://localhost:3000', trace: 'retain-on-failure' },
  webServer: {
    // Re-seeding REPLACES all products, so only point MONGODB_URI at a test database.
    command: 'node ../server/seed.js && node server.js',
    url: 'http://localhost:5001/config',
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
