import { api, esc, formatPrice, productCard, getSettings, waistIn, hipIn, waistSize, sizeChip, sizeHue, thumbUrl } from "./common.js";
import { showcase, ticker } from "./fx.js";

const WAIST_TOLERANCE = 1;
const HIP_TOLERANCE = 1.5;

const $ = (id) => document.getElementById(id);
const pairs = (n) => `${n} ${n === 1 ? "pair" : "pairs"}`;

function renderHero(inStock) {
  if (inStock.length) {
    const pill = $("hero-status");
    pill.querySelector('[data-stat="stock"]').textContent = `${pairs(inStock.length)} in stock`;
    pill.querySelector('[data-stat="price"]').textContent = `from ${formatPrice(Math.min(...inStock.map((p) => p.price)))}`;
    pill.hidden = false;
  }
  const shown = showcase($("hero-media"), inStock.filter((p) => p.images.length).map((p) => ({
    img: thumbUrl(p.images[0]),
    name: p.name,
    price: formatPrice(p.price),
    href: `/p/${p.slug}`,
    chip: sizeChip(waistSize(p)),
  })));
  if (!shown) $("hero-media").remove();
  ticker($("ticker"), inStock.map((p) => ({
    text: `${p.name}${waistSize(p) ? ` W${waistSize(p)}` : ""}`,
    price: formatPrice(p.price),
    href: `/p/${p.slug}`,
  })));
}

function bySize(inStock) {
  const groups = new Map();
  for (const p of inStock) {
    const s = waistSize(p);
    if (s == null) continue;
    if (!groups.has(s)) groups.set(s, []);
    groups.get(s).push(p);
  }
  return [...groups].sort((a, b) => a[0] - b[0]);
}

function renderSizeCards(groups) {
  if (!groups.length) return;
  $("size-cards").innerHTML = groups.map(([size, items]) => {
    const cover = items.find((p) => p.images.length)?.images[0];
    return `
      <a class="cfield pick-card" style="--c:var(--f${size % 8})" href="/shop?waist=${size}">
        <span class="pick-top"><span>Waist</span><span class="pick-badge"><span class="ping"></span>${pairs(items.length)}</span></span>
        <span class="pick-title num">W${size}</span>
        ${cover ? `<span class="pick-photo"><img src="${thumbUrl(cover)}" alt="" loading="lazy"></span>` : ""}
        <ul class="pick-list">${items.slice(0, 3).map((p) => `
          <li>${p.images[0] ? `<img src="${thumbUrl(p.images[0])}" alt="" loading="lazy">` : "<span></span>"}<span>${esc(p.name)}</span><b>${formatPrice(p.price)}</b></li>`).join("")}</ul>
      </a>`;
  }).join("");
  $("size-section").hidden = false;
}

function renderFinder(inStock, groups) {
  const picks = $("size-picks");
  picks.innerHTML = groups.length
    ? groups.map(([s, items]) => `
        <button class="size-pick" type="button" data-size="${s}" aria-pressed="false" style="--c:${sizeHue(s)}">
          ${sizeChip(s)}<span class="num">${pairs(items.length)}</span>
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
      ? `${pairs(matches.length)} within ${WAIST_TOLERANCE} in of a ${waist} in waist${hip != null ? ` and ${HIP_TOLERANCE} in of a ${hip} in hip` : ""}`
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
  const products = await api("/api/products").catch(() => []);
  const inStock = products.filter((p) => p.in_stock);
  const groups = bySize(inStock);

  renderHero(inStock);
  renderSizeCards(groups);
  renderFinder(inStock, groups);

  const list = [...inStock, ...products.filter((p) => !p.in_stock)].slice(0, 8);
  $("latest").innerHTML = list.length ? list.map(productCard).join("") : '<p class="empty">No products listed yet.</p>';

  const { whatsapp_number } = await getSettings();
  $("ask-section").hidden = !whatsapp_number;
}

init();
