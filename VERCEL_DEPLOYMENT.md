# Deploying ParkWise to Vercel

The React app and the Express API run in one Vercel project on the same domain. The database is MongoDB Atlas, whose free tier is enough. Vercel's free Hobby plan is for personal, non-commercial projects.

## 1. Create the database

1. Sign up at [MongoDB Atlas](https://www.mongodb.com/cloud/atlas/register) and create a free cluster in AWS `us-east-1`, close to Vercel's default region.
2. Under **Database Access**, add a user with a generated password.
3. Under **Network Access**, allow `0.0.0.0/0`. Vercel has no fixed IP address on the free plan, so the password is what protects the database.
4. Copy the connection string. The data goes in a database named `parkwise`.

Or let Vercel do all of this once the project exists. It creates the cluster and sets `MONGODB_URI`:

```bash
npx vercel link
npx vercel integration add mongodbatlas --meta clusterTier=FREE --meta vercelRegion=iad1 -e production
```

The lots and the admin account are created on the first visit.

## 2. Create the Vercel project

Import the GitHub repo at [vercel.com/new](https://vercel.com/new). Keep the root directory as it is. `vercel.json` sets everything else.

Add these environment variables before you deploy:

| Variable | Value |
|---|---|
| `MONGODB_URI` | The Atlas connection string |
| `JWT_SECRET` | A new one: `openssl rand -hex 32` |
| `ADMIN_PASSWORD` | A strong password for the admin account |
| `ADMIN_EMAIL` | Optional. The default is `admin@stonybrook.edu` |
| `CRON_SECRET` | `openssl rand -hex 32`. Lets Vercel run the daily expiry check |
| `VITE_REACT_APP_MAPBOX_TOKEN` | Your public Mapbox token |
| `VITE_STRIPE_PUBLISHABLE_KEY` | Stripe test key, `pk_test_...` |
| `STRIPE_SECRET_KEY` | Stripe test key, `sk_test_...` |
| `STRIPE_WEBHOOK_SECRET` | From step 3 |
| `ANTHROPIC_API_KEY` | Optional. Without it, the chatbot uses built-in replies |

Don't set `VITE_REACT_APP_API_URL`, `PORT` or `CLIENT_URL`. The site finds its own API.

Variables that start with `VITE_` are built into the public site, so never put a secret in one. Redeploy after changing any variable.

## 3. Connect Stripe

In Stripe's test mode, add a webhook for `https://YOUR-SITE/webhook/stripe` with the events `payment_intent.succeeded` and `payment_intent.payment_failed`. Put its signing secret in `STRIPE_WEBHOOK_SECRET` and redeploy.

## 4. Check it

- `https://YOUR-SITE/api/lots` shows parking lots.
- You can sign in as the admin.
- A new student account can sign in once the admin approves it.

## If something goes wrong

Look at the project's **Logs** page in Vercel.

| Problem | Likely cause |
|---|---|
| "The database is unavailable" | `MONGODB_URI` is wrong, or Atlas doesn't allow `0.0.0.0/0` |
| Every API request fails | `JWT_SECRET` isn't set |
| Admin can't sign in | `ADMIN_PASSWORD` wasn't set. Add it and redeploy |
| The map is blank | The Mapbox token is missing or limited to other URLs |
