import { api, esc, formatPrice, productCard, getCategories, icons, waistIn, hipIn, waistSize, sizeChip, sizeHue, stockTag, thumbUrl } from "./common.js";

const WAIST_TOLERANCE = 1;
const HIP_TOLERANCE = 1.5;

const $ = (id) => document.getElementById(id);

function renderHero(inStock) {
  const mosaic = $("mosaic");
  const featured = inStock.filter((p) => p.images.length).slice(0, 3);
  if (featured.length === 3) {
    mosaic.innerHTML = featured.map((p, i) => `
      <a href="/p/${esc(p.slug)}">
        <img src="${i === 0 ? `/img/${p.images[0].id}` : thumbUrl(p.images[0])}" alt="${esc(p.name)}" decoding="async"${i === 0 ? ' fetchpriority="high"' : ""}>
        <span class="mosaic-label">${sizeChip(waistSize(p))}<span class="t">${esc(p.name)}</span></span>
      </a>`).join("");
  } else {
    mosaic.remove();
  }
  if (!inStock.length) return;
  const sizes = inStock.map(waistSize).filter((s) => s != null);
  const meta = $("hero-meta");
  meta.querySelector('[data-stat="stock"]').textContent = `${inStock.length} ${inStock.length === 1 ? "pair" : "pairs"}`;
  meta.querySelector('[data-stat="price"]').textContent = formatPrice(Math.min(...inStock.map((p) => p.price)));
  meta.querySelector('[data-stat="sizes"]').textContent = sizes.length ? `${Math.min(...sizes)} to ${Math.max(...sizes)} in` : "–";
  meta.hidden = false;
}

function renderFinder(inStock) {
  const counts = new Map();
  for (const p of inStock) {
    const s = waistSize(p);
    if (s != null) counts.set(s, (counts.get(s) || 0) + 1);
  }
  const picks = $("size-picks");
  const sizes = [...counts.keys()].sort((a, b) => a - b);
  picks.innerHTML = sizes.length
    ? sizes.map((s) => `
        <button class="size-pick" type="button" data-size="${s}" aria-pressed="false" style="--c:${sizeHue(s)}">
          ${sizeChip(s)}<span class="num">${counts.get(s)} ${counts.get(s) === 1 ? "pair" : "pairs"}</span>
        </button>`).join("")
    : '<p class="form-error">Nothing in stock right now.</p>';

  const form = $("finder-form");
  const show = (waist, hip) => {
    const matches = inStock
      .filter((p) => {
        const w = waistIn(p);
        if (w == null || Math.abs(w - waist) > WAIST_TOLERANCE) return false;
        if (hip == null) return true;
        const h = hipIn(p);
        return h != null && Math.abs(h - hip) <= HIP_TOLERANCE;
      })
      .sort((a, b) => Math.abs(waistIn(a) - waist) - Math.abs(waistIn(b) - waist));
    const near = [...new Set(matches.map(waistSize))].sort((a, b) => a - b);
    $("finder-title").textContent = matches.length
      ? `${matches.length} ${matches.length === 1 ? "pair" : "pairs"} within ${WAIST_TOLERANCE} in of a ${waist} in waist${hip != null ? ` and ${HIP_TOLERANCE} in of a ${hip} in hip` : ""}`
      : `No pairs in stock near a ${waist} in waist${hip != null ? ` and ${hip} in hip` : ""}`;
    $("finder-grid").innerHTML = matches.map(productCard).join("");
    $("finder-link").hidden = !matches.length;
    $("finder-link").href = `/shop?waist=${near.join(",")}`;
    $("finder-results").hidden = false;
    picks.querySelectorAll("[data-size]").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.size) === waist && hip == null)));
  };

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const waist = parseFloat(form.waist.value);
    if (!Number.isFinite(waist)) {
      form.waist.focus();
      return;
    }
    const hip = parseFloat(form.hip.value);
    show(waist, Number.isFinite(hip) ? hip : null);
  });
  picks.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-size]");
    if (!btn) return;
    form.waist.value = btn.dataset.size;
    form.hip.value = "";
    show(Number(btn.dataset.size), null);
  });
}

async function init() {
  const [products, categories] = await Promise.all([api("/api/products").catch(() => []), getCategories()]);
  const inStock = products.filter((p) => p.in_stock);

  renderHero(inStock);
  renderFinder(inStock);

  $("categories").innerHTML = categories.map((c, i) => `
    <a class="category-row" href="/shop/${esc(c.slug)}">
      <span class="idx num">${String(i + 1).padStart(2, "0")}</span>
      <span class="name">${esc(c.name)}</span>
      <span class="count num">${c.in_stock_count ? `<span class="stock">${c.in_stock_count} in stock</span>` : stockTag({ in_stock: false })}</span>
      <span class="go" aria-hidden="true">${icons.arrow}</span>
    </a>`).join("");

  const list = [...inStock, ...products.filter((p) => !p.in_stock)].slice(0, 8);
  $("latest").innerHTML = list.length ? list.map(productCard).join("") : '<p class="empty">No products listed yet.</p>';
}

init();
