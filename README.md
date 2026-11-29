# Stine Jeans

Online jeans shop. Cloudflare Workers, D1 and plain JavaScript.

https://stine-jeans.austinedearan.workers.dev

## Run

```
npm install
npm run db:migrate
npm run dev
```

Needs a `.dev.vars` file with `ADMIN_PASSWORD` and `SESSION_SECRET`. Add `MPESA_ENV=simulate` to test checkout without M-Pesa. The admin is at `/admin`.

## Deploy

```
npm run db:migrate:remote
npm run deploy
```

M-Pesa uses the secrets `MPESA_CONSUMER_KEY`, `MPESA_CONSUMER_SECRET`, `MPESA_SHORTCODE` and `MPESA_PASSKEY`. Set `MPESA_ENV` to `production` in `wrangler.toml` to take real payments.
