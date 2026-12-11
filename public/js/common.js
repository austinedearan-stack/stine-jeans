import { reveal } from "./fx.js";

export const CM_PER_IN = 2.54;
export const HIP_OVER_WAIST_IN = 10;

export const FITS = ["Bootcut", "Straight", "Skinny", "Slim", "Flare", "Wide leg", "Mom", "Boyfriend", "Relaxed", "Tapered"];

export const WASHES = [
  { name: "Light blue", hex: "#a9c6e4" },
  { name: "Mid blue", hex: "#5d86bd" },
  { name: "Dark blue", hex: "#2b4576" },
  { name: "Indigo", hex: "#272f66" },
  { name: "Black", hex: "#17181c" },
  { name: "Grey", hex: "#8b9099" },
  { name: "White", hex: "#eeece6" },
];

const HUES = 8;

export const icons = {
  arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  left: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m15 6-6 6 6 6"/></svg>',
  right: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg>',
  plus: '<svg class="i-plus" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  check: '<svg class="i-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
  bag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M5 8h14l-1 12H6L5 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2" stroke-linecap="round"/></svg>',
  mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="1.5"/><path d="m3.5 6 8.5 7 8.5-7"/></svg>',
  whatsapp: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12.04 2a9.9 9.9 0 0 0-8.5 15l-1.4 5.1 5.24-1.37A9.9 9.9 0 1 0 12.04 2Zm0 18.1a8.2 8.2 0 0 1-4.18-1.15l-.3-.18-3.1.82.83-3.03-.2-.31a8.2 8.2 0 1 1 6.95 3.85Zm4.5-6.14c-.25-.12-1.46-.72-1.69-.8-.23-.08-.39-.12-.55.12-.17.25-.64.8-.78.97-.14.16-.29.18-.54.06a6.7 6.7 0 0 1-1.98-1.22 7.4 7.4 0 0 1-1.37-1.7c-.14-.25 0-.38.11-.5l.37-.43c.13-.15.17-.25.25-.41.08-.17.04-.31-.02-.43-.06-.13-.55-1.33-.76-1.82-.2-.48-.4-.41-.55-.42h-.47a.9.9 0 0 0-.65.3 2.74 2.74 0 0 0-.85 2.04 4.76 4.76 0 0 0 1 2.53c.12.16 1.7 2.6 4.12 3.65.58.25 1.03.4 1.38.5.58.19 1.11.16 1.53.1.47-.07 1.46-.6 1.66-1.17.2-.58.2-1.07.15-1.17-.06-.1-.22-.17-.47-.29Z"/></svg>',
};

export function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

export function formatPrice(n) {
  return `KSh ${Number(n || 0).toLocaleString("en-US")}`;
}

export function waistIn(p) {
  return p.waist_flat_cm ? (p.waist_flat_cm * 2) / CM_PER_IN : null;
}

export function hipEstimated(p) {
  return !p.hip_flat_cm && Boolean(p.waist_flat_cm);
}

export function hipIn(p) {
  if (p.hip_flat_cm) return (p.hip_flat_cm * 2) / CM_PER_IN;
  return p.waist_flat_cm ? waistIn(p) + HIP_OVER_WAIST_IN : null;
}

export function lengthIn(p) {
  return p.length_cm ? p.length_cm / CM_PER_IN : null;
}

export function waistSize(p) {
  const w = waistIn(p);
  return w == null ? null : Math.round(w);
}

export function fmt1(n) {
  if (n == null) return "–";
  const r = Math.round(n * 10) / 10;
  return Number.isInteger(r) ? String(r) : r.toFixed(1);
}

export function lengthText(p, unit) {
  if (!p.length_cm) return "–";
  return unit === "in" ? `${fmt1(lengthIn(p))} in` : `${fmt1(p.length_cm)} cm`;
}

export function sizeHue(size) {
  return `var(--h${((size % HUES) + HUES) % HUES})`;
}

export function fitHue(fit) {
  let i = FITS.findIndex((f) => f.toLowerCase() === String(fit).toLowerCase());
  if (i < 0) i = [...String(fit)].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  return `var(--h${(i * 3 + 2) % HUES})`;
}

export function washHex(wash) {
  return WASHES.find((w) => w.name.toLowerCase() === String(wash).toLowerCase())?.hex || null;
}

export function sizeChip(size, large = false) {
  if (size == null) return "";
  return `<span class="size-chip${large ? " lg" : ""}" style="--c:${sizeHue(size)}" title="Waist ${size} in">W${size}</span>`;
}

export function fitTag(fit) {
  return fit ? `<span class="tag" style="--c:${fitHue(fit)}">${esc(fit)}</span>` : "";
}

export function washSwatch(wash) {
  if (!wash) return "";
  const hex = washHex(wash);
  return `<span class="wash"><i${hex ? ` style="background:${hex}"` : ""}></i>${esc(wash)}</span>`;
}

export function stockTag(p) {
  if (p.published === false) return '<span class="stock is-hidden">Hidden</span>';
  return p.in_stock ? '<span class="stock">In stock</span>' : '<span class="stock is-sold">Sold</span>';
}

const store = {
  get(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  },
  set(key, value) {
    try { localStorage.setItem(key, value); } catch {}
  },
};

export const cart = {
  ids() {
    try {
      const list = JSON.parse(store.get("stine-cart") || "[]");
      return Array.isArray(list) ? list.filter(Number.isInteger) : [];
    } catch {
      return [];
    }
  },
  has(id) {
    return this.ids().includes(id);
  },
  save(ids) {
    store.set("stine-cart", JSON.stringify(ids));
    document.dispatchEvent(new CustomEvent("cartchange"));
  },
  add(id) {
    if (!this.has(id)) this.save([...this.ids(), id]);
  },
  remove(id) {
    this.save(this.ids().filter((x) => x !== id));
  },
  toggle(id) {
    if (this.has(id)) this.remove(id);
    else this.add(id);
  },
  clear() {
    this.save([]);
  },
};

export function getUnit() {
  return store.get("stine-unit") === "in" ? "in" : "cm";
}

export function setUnit(unit) {
  store.set("stine-unit", unit);
  document.dispatchEvent(new CustomEvent("unitchange", { detail: unit }));
}

export function bindUnitToggle(root) {
  const buttons = root.querySelectorAll("[data-unit]");
  const sync = () => buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.unit === getUnit())));
  buttons.forEach((b) => b.addEventListener("click", () => setUnit(b.dataset.unit)));
  document.addEventListener("unitchange", sync);
  sync();
}

export async function api(path, options) {
  const res = await fetch(path, { headers: { accept: "application/json" }, ...options });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw Object.assign(new Error(body.error || `Request failed (${res.status})`), { status: res.status, data: body });
  }
  return res.json();
}

let settingsPromise;
export function getSettings() {
  settingsPromise ||= api("/api/settings").catch(() => ({ whatsapp_number: "", contact_email: "", payments: "off" }));
  return settingsPromise;
}

let categoriesPromise;
export function getCategories() {
  categoriesPromise ||= api("/api/categories").catch(() => []);
  return categoriesPromise;
}

export function whatsappLink(number, text) {
  if (!number) return null;
  return `https://wa.me/${number}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

export function mailLink(email, subject, body) {
  if (!email) return null;
  const params = [subject && `subject=${encodeURIComponent(subject)}`, body && `body=${encodeURIComponent(body)}`].filter(Boolean);
  return `mailto:${email}${params.length ? `?${params.join("&")}` : ""}`;
}

export function thumbUrl(img) {
  return `/img/${img.id}?size=thumb`;
}

export function addAttrs(p, flyFrom = "") {
  return `data-add="${p.id}" data-name="${esc(p.name)}" data-price="${formatPrice(p.price)}" data-img="${p.images[0]?.id || ""}"${flyFrom ? ` data-fly="${flyFrom}"` : ""}`;
}

export function addButton(p) {
  if (!p.in_stock) return "";
  const inCart = cart.has(p.id);
  return `<button class="card-add" type="button" ${addAttrs(p)} aria-pressed="${inCart}" aria-label="${inCart ? "Remove" : "Add"} ${esc(p.name)} ${inCart ? "from" : "to"} cart">${icons.plus}${icons.check}</button>`;
}

export function productCard(p) {
  const imgs = p.images.slice(0, 2).map((img, i) =>
    i === 0
      ? `<img src="${thumbUrl(img)}" alt="${esc(p.name)}" loading="lazy" decoding="async"${img.width ? ` width="${img.width}" height="${img.height}"` : ""}>`
      : `<img data-src="${thumbUrl(img)}" alt="" decoding="async">`
  ).join("");
  const measures = [
    p.waist_flat_cm ? `<span><b>Waist</b>${fmt1(waistIn(p))} in</span>` : "",
    hipIn(p) ? `<span><b>Hip</b>${fmt1(hipIn(p))} in</span>` : "",
    p.length_cm ? `<span><b>Length</b><span data-length="${p.length_cm}">${lengthText(p, getUnit())}</span></span>` : "",
  ].join("");
  const tags = fitTag(p.fit) + washSwatch(p.wash);
  const href = `/p/${esc(p.slug)}`;
  return `
    <article class="card${p.in_stock ? "" : " is-sold"}">
      <div class="card-figure">
        <a class="card-media" href="${href}" tabindex="-1" aria-hidden="true">
          <span class="card-size">${sizeChip(waistSize(p))}</span>
          ${p.in_stock ? "" : '<span class="badge-sold">Sold</span>'}
          ${imgs || '<span class="card-noimg">No photo</span>'}
        </a>
        ${addButton(p)}
      </div>
      <div class="card-top">
        <a class="card-name" href="${href}">${esc(p.name)}</a>
        <span class="card-price num">${formatPrice(p.price)}</span>
      </div>
      <div class="card-tags">${tags}</div>
      <div class="card-measure num">${measures}</div>
    </article>`;
}

export function refreshLengths(root = document) {
  const unit = getUnit();
  root.querySelectorAll("[data-length]").forEach((el) => {
    el.textContent = lengthText({ length_cm: Number(el.dataset.length) }, unit);
  });
}

function syncCart() {
  const ids = cart.ids();
  document.querySelectorAll("[data-cart-count]").forEach((el) => {
    el.textContent = ids.length;
    el.hidden = ids.length === 0;
  });
  document.querySelectorAll("[data-add]").forEach((btn) => {
    const inCart = ids.includes(Number(btn.dataset.add));
    btn.setAttribute("aria-pressed", String(inCart));
    if (btn.classList.contains("card-add")) {
      btn.setAttribute("aria-label", `${inCart ? "Remove" : "Add"} ${btn.dataset.name} ${inCart ? "from" : "to"} cart`);
    }
  });
}

function initHoverImages() {
  document.addEventListener("mouseover", (e) => {
    const img = e.target.closest?.(".card")?.querySelector("img[data-src]");
    if (!img) return;
    img.src = img.dataset.src;
    img.removeAttribute("data-src");
  });
}

function reducedMotion() {
  return matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function bumpCart() {
  const link = document.querySelector(".cart-link");
  if (!link) return;
  link.classList.remove("bump");
  void link.offsetWidth;
  link.classList.add("bump");
}

function flyToCart(source) {
  const target = document.querySelector(".cart-link");
  if (!source || !target || reducedMotion()) return bumpCart();
  const from = source.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  if (!from.width || from.bottom < 0 || from.top > innerHeight) return bumpCart();
  const ghost = document.createElement("img");
  ghost.src = source.currentSrc || source.src;
  ghost.alt = "";
  ghost.className = "fly-ghost";
  Object.assign(ghost.style, { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px` });
  document.body.append(ghost);
  const dx = to.left + to.width / 2 - (from.left + from.width / 2);
  const dy = to.top + to.height / 2 - (from.top + from.height / 2);
  const end = Math.max(0.06, 30 / from.width);
  const mid = (1 + end) / 2.4;
  const animation = ghost.animate(
    [
      { transform: "translate(0, 0) scale(1)", opacity: 1 },
      { transform: `translate(${dx * 0.45}px, ${dy * 0.85 - 30}px) scale(${mid})`, opacity: 0.95, offset: 0.5 },
      { transform: `translate(${dx}px, ${dy}px) scale(${end})`, opacity: 0.25 },
    ],
    { duration: 650, easing: "cubic-bezier(.45, 0, .2, 1)" }
  );
  animation.onfinish = () => {
    ghost.remove();
    bumpCart();
  };
}

let toastEl;
function cartToast({ name, price, img }) {
  if (location.pathname.replace(/\/+$/, "") === "/cart") return;
  if (!toastEl) {
    toastEl = document.createElement("div");
    toastEl.className = "cart-toast";
    toastEl.setAttribute("role", "status");
    document.body.append(toastEl);
    toastEl.addEventListener("click", (e) => { if (e.target.closest(".x")) toastEl.classList.remove("show"); });
    toastEl.addEventListener("animationend", (e) => { if (e.animationName === "drain") toastEl.classList.remove("show"); });
  }
  const count = cart.ids().length;
  toastEl.classList.remove("show");
  toastEl.innerHTML = `
    ${img ? `<img src="${thumbUrl({ id: esc(img) })}" alt="">` : "<span></span>"}
    <div>
      <div class="label">${icons.check.replace(' class="i-check"', "")} Added to cart</div>
      <div class="name">${esc(name)}</div>
      <div class="price num">${esc(price)}</div>
    </div>
    <button class="x" type="button" aria-label="Dismiss"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
    <div class="actions">
      <a class="btn btn-indigo btn-sm" href="/cart">View cart (${count})</a>
    </div>
    <div class="bar"><i></i></div>`;
  void toastEl.offsetWidth;
  toastEl.classList.add("show");
  if (reducedMotion()) setTimeout(() => toastEl.classList.remove("show"), 4500);
}

function initCart() {
  document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-add]");
    if (!btn) return;
    e.preventDefault();
    const id = Number(btn.dataset.add);
    if (cart.has(id)) {
      cart.remove(id);
      if (toastEl) toastEl.classList.remove("show");
      return;
    }
    const source = btn.dataset.fly
      ? document.querySelector(btn.dataset.fly)
      : btn.closest(".card")?.querySelector(".card-media img");
    const info = { name: btn.dataset.name, price: btn.dataset.price, img: btn.dataset.img };
    cart.add(id);
    const pressed = document.querySelector(`.card-add[data-add="${id}"]`);
    if (pressed) {
      pressed.classList.add("just-added");
      pressed.addEventListener("animationend", () => pressed.classList.remove("just-added"), { once: true });
    }
    flyToCart(source);
    cartToast(info);
  });
  document.addEventListener("cartchange", syncCart);
  window.addEventListener("storage", (e) => { if (e.key === "stine-cart") syncCart(); });
  syncCart();
}

function paintBrowserBar() {
  const meta = document.querySelector('meta[name="theme-color"]');
  const bg = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim();
  if (meta && bg) meta.content = bg;
}

function initTheme() {
  paintBrowserBar();
  const btn = document.querySelector(".theme-toggle");
  if (!btn) return;
  btn.addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
    document.documentElement.dataset.theme = next;
    store.set("stine-theme", next);
    paintBrowserBar();
  });
}

async function initHeader() {
  const nav = document.querySelector(".main-nav");
  const here = location.pathname.replace(/\/+$/, "") || "/";
  if (nav) {
    const cats = await getCategories();
    nav.innerHTML = [
      `<a href="/shop"${here === "/shop" ? ' aria-current="page"' : ""}>Shop all</a>`,
      ...cats.map((c) => `<a href="/shop/${esc(c.slug)}"${here === `/shop/${c.slug}` ? ' aria-current="page"' : ""}>${esc(c.name)}</a>`),
    ].join("");
    const footerCats = document.querySelector("[data-footer-categories]");
    if (footerCats) footerCats.innerHTML = cats.map((c) => `<li><a href="/shop/${esc(c.slug)}">${esc(c.name)}</a></li>`).join("");
  }
  const { whatsapp_number, contact_email } = await getSettings();
  document.querySelectorAll("[data-email]").forEach((el) => {
    el.hidden = !contact_email;
    if (contact_email) {
      el.href = mailLink(contact_email);
      el.textContent = contact_email;
    }
  });
  document.querySelectorAll("[data-wa]").forEach((el) => {
    const link = whatsappLink(whatsapp_number);
    el.hidden = !link;
    if (link) el.href = link;
  });
  const year = document.querySelector("[data-year]");
  if (year) year.textContent = new Date().getFullYear();
}

if (document.querySelector(".site-header")) {
  initTheme();
  initCart();
  initHoverImages();
  initHeader();
  reveal();
}
