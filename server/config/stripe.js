/**
 * Shared Stripe client.
 *
 * Without STRIPE_SECRET_KEY the app still starts, so the rest of it can be used
 * locally. Stripe rejects the placeholder key, so any payment attempt fails.
 */
module.exports = require('stripe')(process.env.STRIPE_SECRET_KEY || 'sk_test_not_configured');
