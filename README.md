# Stine Jeans

Storefront and admin panel on Cloudflare Workers with a D1 database. Product photos are stored in D1.

## Run locally

```
npm install
npm run db:migrate
npm run dev
```

- Site: http://localhost:8787
- Admin: http://localhost:8787/admin
- Admin password: `ADMIN_PASSWORD` in `.dev.vars`

Load the products from the photo folder (with `npm run dev` running in another terminal):

```
npm run seed
npm run seed -- --dir "C:\path\to\jeans"
```

The seed skips products that already exist.

## Measurements

Enter all measurements in centimetres, laid flat.

| Field | Stored | Shown on site |
|---|---|---|
| Length | cm | cm or inches (customer toggle) |
| Waist (flat) | cm | flat × 2 ÷ 2.54, inches |
| Hip (flat) | cm | flat × 2 ÷ 2.54, inches |

The waist size tag (W28, W31 ...) is the waist in inches rounded to the nearest whole number.

## Colour coding

| What | How it shows | Where it is set |
|---|---|---|
| Waist size | Solid coloured chip, one colour per size | Calculated from the flat waist |
| Fit | Tinted tag, one colour per fit | Fit list in `public/js/common.js` (`FITS`) |
| Wash | Dot in the denim shade | Wash list in `public/js/common.js` (`WASHES`) |
| Stock | Green in stock, red sold, grey hidden | Switches in the admin |

## Orders

Every order gets a reference (`SJ-XXXXX`).

| Status | Meaning | Effect on stock |
|---|---|---|
| Awaiting payment | M-Pesa request is open on the customer's phone | Items are held for 5 minutes |
| Payment failed | Cancelled, timed out or declined. Deleted after 7 days | None |
| Paid | M-Pesa confirmed the payment | Items are marked sold |
| New, unpaid | Placed while online payment is off | None |
| Confirmed, Completed | Set by you in the admin | Items are marked sold |
| Cancelled | Set by you in the admin | Items go back in stock |

## M-Pesa payments

The checkout uses M-Pesa STK push (Safaricom Daraja). The mode shows in Admin > Settings.

| Mode | When | What happens |
|---|---|---|
| Not set up | No M-Pesa keys on the server | Orders are saved unpaid and the customer sends them on WhatsApp or email |
| Test mode | `MPESA_ENV=simulate` in `.dev.vars`, localhost only | Fake payment that succeeds after 6 seconds. A phone ending `0001` is cancelled, `0002` has no balance |
| Sandbox | Keys set, `MPESA_ENV = "sandbox"` | Real Daraja test system, no real money |
| Live | Keys set, `MPESA_ENV = "production"` | Real payments |

### Switch on the sandbox

1. Sign up at https://developer.safaricom.co.ke and create an app with the "Lipa Na M-Pesa Sandbox" product. Copy its consumer key and consumer secret.
2. Take the test shortcode and passkey from the Daraja "Test Credentials" page.
3. Save them on Cloudflare. Each command asks for the value privately:

```
npx wrangler secret put MPESA_CONSUMER_KEY
npx wrangler secret put MPESA_CONSUMER_SECRET
npx wrangler secret put MPESA_SHORTCODE
npx wrangler secret put MPESA_PASSKEY
npm run deploy
```

Safaricom reports each payment to `/api/mpesa/callback/...` on the live address, so real prompts only work on the deployed site, not on localhost.

### Go live

1. Complete "Go Live" in the Daraja portal for your Paybill or Till and get the production key, secret and passkey.
2. Run the four `wrangler secret put` commands again with the production values.
3. In `wrangler.toml` set `MPESA_ENV = "production"`.
4. For a Till (Buy Goods) number, also set `MPESA_TRANSACTION_TYPE = "CustomerBuyGoodsOnline"` and add `MPESA_PARTY_B = "<till number>"` under `[vars]`; `MPESA_SHORTCODE` is then the store number Safaricom gives you.
5. `npm run deploy`.

Refunds are not automatic. Cancel the order in the admin, then send the money back from your M-Pesa.

## Deploy to Cloudflare (free plan)

```
npx wrangler login
npx wrangler d1 create stine-jeans
```

Copy the `database_id` it prints into `wrangler.toml`, then:

```
npm run db:migrate:remote
npx wrangler secret put ADMIN_PASSWORD
npx wrangler secret put SESSION_SECRET
npm run deploy
```

Use a long random string for `SESSION_SECRET`. Then load the products into the live site:

```
$env:ADMIN_PASSWORD = "your-live-password"
npm run seed -- --url https://stine-jeans.<your-subdomain>.workers.dev
```

Set the WhatsApp number in Admin > Settings after deploying.

## Limits

- 8 photos per product. The admin panel resizes photos to 1600 px before upload and also saves a 640 px copy for product grids.
- D1 free plan: 5 GB storage. At roughly 250 KB per photo, that is about 20,000 photos.
