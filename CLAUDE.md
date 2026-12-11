# Stine Jeans

Online shop for one-off pairs of jeans in Kenya (prices in KSh, M-Pesa checkout, WhatsApp contact). Every pair is a single item with its own measured waist, hip and length, so a product is either in stock or sold.

Live site: https://stine-jeans.austinedearan.workers.dev

## Stack

- Cloudflare Worker (`src/`) with a D1 database, static files in `public/`.
- Plain JavaScript ES modules, plain CSS, no framework and no build step. Do not add one.
- Only dependency is `wrangler`.

## Commands

```
npm run dev                 local server at http://localhost:8787 (uses .dev.vars)
npm run db:migrate          apply migrations to the local database
npm run db:migrate:remote   apply migrations to the live database
npm run photos              replace product photos (see Photos below)
npm run deploy              publish the Worker and public/ to the live site
```

`.dev.vars` holds `ADMIN_PASSWORD`, `SESSION_SECRET` and `MPESA_ENV=simulate` for local use. It is not committed.

## Layout

| Path | What it is |
| --- | --- |
| `src/index.js` | All routes: public API, admin API, orders, M-Pesa, image serving, HTML rewriting for `/p/<slug>` and `/shop/<category>` |
| `src/auth.js`, `src/http.js`, `src/mpesa.js` | Admin session, helpers, M-Pesa STK push |
| `migrations/` | D1 schema. Add a new numbered file, never edit an applied one |
| `public/*.html` | Home, shop, product, cart, 404. Header and footer markup is repeated in each file |
| `public/js/common.js` | Shared helpers, product card, cart, theme. Imported by every page script |
| `public/js/home.js`, `shop.js`, `product.js`, `cart.js` | One script per page |
| `public/js/fx.js` + `public/css/fx.css` | Effects layer: hero showcase, ticker, colour panels, scroll reveal |
| `public/css/site.css` | Base styles and all design tokens |
| `public/admin/`, `public/js/admin.js`, `public/css/admin.css` | Admin at `/admin` |
| `scripts/seed.mjs`, `scripts/photos.mjs` | Create the first products; replace product photos |
| `scripts/phone-shots.mjs` | Phone-width screenshots for checking a change (see Checking a visual change) |

## Design

- Tokens are CSS variables at the top of `public/css/site.css`, with a `[data-theme="light"]` override block. Use the tokens, do not hard-code colours.
- Dark theme is the default. Check both themes after a visual change.
- Font is Archivo (Google Fonts). Indigo is the primary colour, copper is the accent, and each waist size has its own hue (`--h0` to `--h7`, `--f0` to `--f7`).
- `site.css` is the base, `fx.css` is loaded after it and overrides it. Put glow, motion and gradient work in `fx.css`.
- Product photos are shown in portrait frames. The ratio is the `--photo` variable (3 / 4). Cards, gallery, thumbnails, cart and toast all use it.
- Respect `prefers-reduced-motion`; both stylesheets already have a block for it.
- Breakpoints: 1080px, 900px, 640px.

## Mobile

Most shoppers are on phones. Design for a 390px wide screen first and check it in both themes before the desktop layout.

- Anything tappable is at least 44px tall at 900px and below. Inputs and selects are 16px there, so iOS does not zoom in on focus.
- Hover effects are switched off for touch screens in the `@media (hover: none)` block at the end of `fx.css`. Add new hover effects to that block too.
- At 900px and below the shop filters are a drawer: `.filters` slides in from the right over `.filters-scrim`, and `bindDrawer` in `shop.js` opens and closes it. Keep the drawer out of the `reveal()` selector in `fx.js`. The reveal sets `transform`, which cancels the drawer's off-screen position and leaves it stuck open.
- At 640px and below the waist-size cards on the home page scroll sideways, and the product gallery changes photo on a sideways swipe.

## Photos

Photos are stored in D1 (`images` table: full image plus a thumbnail), not as files. Limits are in `src/index.js`: 8 photos per product, 1.9 MB full, 400 KB thumbnail.

Format for every product photo:

- Upright, waist at the top. Full front first (it is the cover), full back second, then close-ups.
- Longest side 1600px, JPEG. Thumbnail longest side 640px.
- Metadata stripped (phone photos carry location).

Source photos are outside the repo, in `%USERPROFILE%\OneDrive\Pictures\jeans`:

- `*.jpeg` in that folder: the first set of photos, named by brand and measurements.
- `edited\Photos-1-001.zip`: the December 2026 reshoot, camera file names only.
- `edited\site-ready\full` and `edited\site-ready\thumb`: processed photos named `<product-slug>__<n>.jpg`. `edited\site-ready\sources.txt` maps each one back to its camera file.

`npm run photos` uploads everything in `site-ready` to the products with matching slugs, puts the new photos first, then deletes the old ones. Add `-- --dry` to preview and `-- --url <site>` to target the live site. For the live site it reads `ADMIN_PASSWORD` from the environment or `LIVE_ADMIN_PASSWORD` from `.dev.vars`.

To prepare a photo with ffmpeg (it applies the phone's rotation first; `transpose=2` turns it a quarter turn anticlockwise, `transpose=1` clockwise, `hflip,vflip` turns it upside down):

```
ffmpeg -i in.jpg -map_metadata -1 -vf "transpose=2,scale='if(gt(iw,ih),1600,-2)':'if(gt(iw,ih),-2,1600)':flags=lanczos,format=yuvj420p" -q:v 3 full.jpg
ffmpeg -i full.jpg -vf "scale='if(gt(iw,ih),640,-2)':'if(gt(iw,ih),-2,640)':flags=lanczos" -q:v 5 thumb.jpg
```

## Working rules

- Match the existing code style: no comments, small functions, template strings for markup, `esc()` on anything from the database.
- Admin passwords are in `.dev.vars`, which is not committed: `ADMIN_PASSWORD` for local, `LIVE_ADMIN_PASSWORD` for the live site. Never write a password into a committed file. The live Worker's own copy is the `ADMIN_PASSWORD` secret (`npx wrangler secret put ADMIN_PASSWORD`).
- The local and live databases are separate. Changing products or photos locally does not change the live site.
- Deploy and change live data only when asked. A change to how photos are framed has to go live together with photos that fit it.
- Commit only when asked.
- Commit messages carry no `Co-Authored-By: Claude` line or any other Claude attribution.

## Checking a visual change

Run `npm run dev`, then take screenshots with headless Edge from PowerShell (the same command from Git Bash writes no file):

```
Start-Process "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" -Wait -NoNewWindow -ArgumentList @("--headless=new","--disable-gpu","--hide-scrollbars","--force-prefers-reduced-motion","--window-size=1440,3300","--virtual-time-budget=9000","--screenshot=C:\path\shot.png","http://127.0.0.1:8787/")
```

`--force-prefers-reduced-motion` is needed, otherwise sections below the fold are captured mid fade-in. Headless Edge will not lay out narrower than about 500px from the command line, so use the phone script for phone widths:

```
node scripts/phone-shots.mjs C:\path\out C:\path\spec.json
```

The spec is a JSON list of shots. Each shot has `name` and `url`, and can have `theme` ("dark" or "light"), `cart` (product ids), `wait` (ms before capture, use 6000 for pages that load products), `full: false` (first screen only), `motion: true` (leave animations on), `width` and `height` (default 390 by 844), and `steps` (a list of `{"click": "<selector>"}`, `{"eval": "<js>"}` or `{"scroll": <y>}`, each with an optional `wait`). It writes `<name>_<n>.png` in 1500px tall pieces and a `report.json` that lists elements wider than the screen and tap targets under 36px.
