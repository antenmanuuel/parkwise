const { defineConfig } = require("cypress");

module.exports = defineConfig({
  e2e: {
    baseUrl: 'http://localhost:5173',
    env: {
      apiUrl: 'http://localhost:8080/api',
    },
    setupNodeEvents(on, config) {
      // implement node event listeners here
    },
  },
});
