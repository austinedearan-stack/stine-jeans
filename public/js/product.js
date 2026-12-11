import {
  api, esc, formatPrice, fmt1, waistIn, hipIn, hipEstimated, waistSize, lengthText, getUnit, bindUnitToggle, refreshLengths,
  getSettings, whatsappLink, productCard, icons, cart, sizeChip, fitTag, washSwatch, stockTag, addAttrs, thumbUrl,
} from "./common.js";

const slug = (location.pathname.match(/^\/p\/([a-z0-9-]+)/) || [])[1];
const root = document.getElementById("product");

function gallery(p) {
  if (!p.images.length) return '<div class="gallery-main"><span class="card-noimg">No photo</span></div>';
  const many = p.images.length > 1;
  return `
    <div class="gallery-main">
      <img id="main-img" src="/img/${p.images[0].id}" alt="${esc(p.name)}, photo 1 of ${p.images.length}">
      ${many ? `
        <button class="gallery-nav prev" type="button" data-step="-1" aria-label="Previous photo">${icons.left}</button>
        <button class="gallery-nav next" type="button" data-step="1" aria-label="Next photo">${icons.right}</button>
        <span class="gallery-count num" id="img-count">1 / ${p.images.length}</span>` : ""}
    </div>
    ${many ? `<div class="thumbs">${p.images.map((img, i) => `
      <button type="button" data-index="${i}" aria-label="Photo ${i + 1}"${i === 0 ? ' aria-current="true"' : ""}>
        <img src="${thumbUrl(img)}" alt="" loading="lazy">
      </button>`).join("")}</div>` : ""}`;
}

function measureRows(p) {
  const rows = [];
  if (p.waist_flat_cm) rows.push(`<tr><th scope="row">Waist</th><td class="num">${fmt1(waistIn(p))} in<small>size ${waistSize(p)}</small></td></tr>`);
  if (hipIn(p)) rows.push(`<tr><th scope="row">Hip</th><td class="num">${fmt1(hipIn(p))} in${hipEstimated(p) ? "<small>size chart</small>" : ""}</td></tr>`);
  if (p.length_cm) rows.push(`<tr><th scope="row">Length</th><td class="num" data-length="${p.length_cm}">${lengthText(p, getUnit())}</td></tr>`);
  return rows.join("");
}

function specs(p) {
  const items = [
    ["Brand", p.brand],
    ["Label size", p.label_size],
    ["Condition", p.item_condition],
    ["Category", p.category_name],
  ].filter(([, v]) => v);
  if (!items.length) return "";
  return `<dl class="spec-list">${items.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join("")}</dl>`;
}

function orderBox(p, wa) {
  if (!p.in_stock) return `<button class="btn btn-outline" type="button" disabled>Sold</button>`;
  const inCart = cart.has(p.id);
  const ask = wa ? `<a class="btn btn-outline" href="${esc(wa)}" target="_blank" rel="noopener">${icons.whatsapp} Ask on WhatsApp</a>` : "";
  return inCart
    ? `<a class="btn btn-indigo" href="/cart">${icons.bag} In your cart. View cart</a>
       <button class="btn btn-outline" type="button" id="cart-remove" data-add="${p.id}">Remove from cart</button>${ask}`
    : `<button class="btn btn-primary" type="button" id="cart-add" ${addAttrs(p, "#main-img")}>${icons.bag} Add to cart</button>${ask}`;
}

function buyBar(p) {
  if (!p.in_stock) return "";
  return `<span class="price num">${formatPrice(p.price)}</span>` + (cart.has(p.id)
    ? `<a class="btn btn-indigo" href="/cart">${icons.bag} View cart</a>`
    : `<button class="btn btn-primary" type="button" ${addAttrs(p, "#main-img")}>${icons.bag} Add to cart</button>`);
}

function render(p, settings) {
  const url = `${location.origin}/p/${p.slug}`;
  const wa = whatsappLink(settings.whatsapp_number, `Hi, I have a question about the ${p.name} (${formatPrice(p.price)}). ${url}`);
  const hasMeasures = p.waist_flat_cm || p.hip_flat_cm || p.length_cm;

  root.innerHTML = `
    <div class="gallery">${gallery(p)}</div>
    <div class="details">
      ${p.brand ? `<p class="eyebrow">${esc(p.brand)}</p>` : ""}
      <h1>${esc(p.name)}</h1>
      <div class="detail-tags">${sizeChip(waistSize(p), true)}${fitTag(p.fit)}${washSwatch(p.wash)}${stockTag(p)}</div>
      <div class="price-row"><span class="price num">${formatPrice(p.price)}</span></div>
      ${hasMeasures ? `
        <table class="measure-table">
          <caption><div class="cap-row"><span class="eyebrow">Measurements</span>
            <div class="seg" role="group" aria-label="Length unit">
              <button type="button" data-unit="cm">cm</button>
              <button type="button" data-unit="in">in</button>
            </div></div></caption>
          <tbody>${measureRows(p)}</tbody>
        </table>
        <p class="measure-note">${hipEstimated(p)
          ? "Waist is measured flat and doubled. Hip is the standard size-chart hip for this waist."
          : "Waist and hip are measured flat and doubled."}</p>` : ""}
      <div class="order-box" id="order-box">${orderBox(p, wa)}</div>
      ${specs(p)}
      ${p.description ? `<p class="description">${esc(p.description)}</p>` : ""}
    </div>`;

  bindUnitToggle(root);
  document.addEventListener("unitchange", () => refreshLengths(document));
  bindGallery(p);

  const box = document.getElementById("order-box");
  const bar = document.createElement("div");
  bar.className = "buy-bar";
  bar.innerHTML = buyBar(p);
  document.body.append(bar);
  document.body.classList.toggle("has-buy-bar", p.in_stock);
  document.addEventListener("cartchange", () => {
    box.innerHTML = orderBox(p, wa);
    bar.innerHTML = buyBar(p);
  });

  document.getElementById("crumbs").innerHTML = `<a href="/">Home</a><span>/</span><a href="/shop">Shop</a><span>/</span>
    <a href="/shop/${esc(p.category_slug)}">${esc(p.category_name)}</a><span>/</span><span>${esc(p.name)}</span>`;
}

function keepInView(thumb) {
  const strip = thumb?.parentElement;
  if (!strip) return;
  const a = thumb.getBoundingClientRect();
  const b = strip.getBoundingClientRect();
  strip.scrollBy({
    left: a.left - b.left - (b.width - a.width) / 2,
    top: a.top - b.top - (b.height - a.height) / 2,
    behavior: "smooth",
  });
}

function bindSwipe(el, onSwipe) {
  let start = null;
  el.addEventListener("touchstart", (e) => {
    start = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
  }, { passive: true });
  el.addEventListener("touchend", (e) => {
    if (!start) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    start = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) onSwipe(dx < 0 ? 1 : -1);
  });
}

function bindGallery(p) {
  const main = document.getElementById("main-img");
  if (!main) return;
  let index = 0;
  const thumbs = [...root.querySelectorAll(".thumbs button")];
  const count = document.getElementById("img-count");
  const show = (i) => {
    index = (i + p.images.length) % p.images.length;
    main.src = `/img/${p.images[index].id}`;
    main.alt = `${p.name}, photo ${index + 1} of ${p.images.length}`;
    thumbs.forEach((t, n) => t.setAttribute("aria-current", String(n === index)));
    keepInView(thumbs[index]);
    if (count) count.textContent = `${index + 1} / ${p.images.length}`;
  };
  root.querySelectorAll("[data-step]").forEach((b) => b.addEventListener("click", () => show(index + Number(b.dataset.step))));
  thumbs.forEach((t) => t.addEventListener("click", () => show(Number(t.dataset.index))));
  if (p.images.length > 1) bindSwipe(main.parentElement, (dir) => show(index + dir));

  const box = document.getElementById("lightbox");
  const boxImg = box.querySelector("img");
  const close = () => box.classList.remove("open");
  main.addEventListener("click", () => {
    boxImg.src = main.src;
    boxImg.alt = main.alt;
    box.classList.add("open");
  });
  box.addEventListener("click", (e) => { if (e.target === box) close(); });
  document.getElementById("lightbox-close").addEventListener("click", close);
  document.addEventListener("keydown", (e) => {
    if (box.classList.contains("open")) {
      if (e.key === "Escape") close();
      return;
    }
    if (e.target.closest("input, textarea, select")) return;
    if (e.key === "ArrowLeft") show(index - 1);
    if (e.key === "ArrowRight") show(index + 1);
  });
}

async function renderRelated(p) {
  const all = await api(`/api/products?category=${encodeURIComponent(p.category_slug)}`).catch(() => []);
  const size = waistSize(p);
  const others = all.filter((x) => x.id !== p.id && x.in_stock);
  const sameSize = size == null ? [] : others.filter((x) => Math.abs((waistSize(x) ?? 99) - size) <= 1);
  const picks = (sameSize.length ? sameSize : others).slice(0, 4);
  if (!picks.length) return;
  document.getElementById("related-title").textContent = sameSize.length ? "Close to this size" : "More jeans";
  document.getElementById("related").innerHTML = picks.map(productCard).join("");
  document.getElementById("related-link").href = `/shop/${p.category_slug}`;
  document.getElementById("related-section").hidden = false;
}

async function init() {
  try {
    const [p, settings] = await Promise.all([api(`/api/products/${slug}`), getSettings()]);
    render(p, settings);
    renderRelated(p);
  } catch {
    root.innerHTML = `<div class="notfound"><h1>Not found</h1><p>This product is no longer listed.</p><a class="btn btn-outline" href="/shop">Back to shop</a></div>`;
  }
}

init();
