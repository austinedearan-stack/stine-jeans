import {
  api, esc, productCard, getCategories, getUnit, bindUnitToggle, refreshLengths,
  hipIn, lengthIn, waistSize, sizeChip, fitTag, washHex, CM_PER_IN,
} from "./common.js";

const $ = (id) => document.getElementById(id);
const slug = (location.pathname.match(/^\/shop\/([a-z0-9-]+)/) || [])[1] || null;
const params = new URLSearchParams(location.search);
const list = (key) => (params.get(key) || "").split(",").map((s) => s.trim()).filter(Boolean);

let products = [];
const state = {
  sold: params.get("sold") === "1",
  waist: new Set(list("waist").map(Number).filter(Number.isFinite)),
  fit: new Set(list("fit")),
  wash: new Set(list("wash")),
  brand: new Set(list("brand")),
};

function num(id) {
  const v = parseFloat($(id).value);
  return Number.isFinite(v) ? v : null;
}

function inRange(value, min, max) {
  if (min == null && max == null) return true;
  if (value == null) return false;
  return (min == null || value >= min - 0.05) && (max == null || value <= max + 0.05);
}

function sorted(items) {
  const by = (fn, dir) => [...items].sort((a, b) => {
    const av = fn(a), bv = fn(b);
    if (av == null) return 1;
    if (bv == null) return -1;
    return dir * (av - bv);
  });
  switch ($("sort").value) {
    case "price-asc": return by((p) => p.price, 1);
    case "price-desc": return by((p) => p.price, -1);
    case "waist-asc": return by((p) => p.waist_flat_cm, 1);
    case "waist-desc": return by((p) => p.waist_flat_cm, -1);
    case "length-asc": return by((p) => p.length_cm, 1);
    case "length-desc": return by((p) => p.length_cm, -1);
    default: return [...items].sort((a, b) => b.in_stock - a.in_stock);
  }
}

function syncUrl() {
  const q = new URLSearchParams();
  for (const key of ["waist", "fit", "wash", "brand"]) if (state[key].size) q.set(key, [...state[key]].join(","));
  if (state.sold) q.set("sold", "1");
  const text = q.toString().replace(/%2C/g, ",");
  history.replaceState(null, "", location.pathname + (text ? `?${text}` : ""));
}

function render() {
  const hMin = num("f-hip-min"), hMax = num("f-hip-max");
  const lMin = num("f-len-min"), lMax = num("f-len-max");
  const unit = getUnit();
  const out = sorted(products.filter((p) =>
    (state.sold || p.in_stock) &&
    (!state.waist.size || state.waist.has(waistSize(p))) &&
    (!state.fit.size || state.fit.has(p.fit)) &&
    (!state.wash.size || state.wash.has(p.wash)) &&
    (!state.brand.size || state.brand.has(p.brand)) &&
    inRange(hipIn(p), hMin, hMax) &&
    inRange(unit === "in" ? lengthIn(p) : p.length_cm, lMin, lMax)
  ));
  $("grid").innerHTML = out.map(productCard).join("");
  $("empty").hidden = out.length > 0;
  $("result-count").textContent = `${out.length} ${out.length === 1 ? "pair" : "pairs"}`;
  for (const [id, key] of [["f-waist", "waist"], ["f-fit", "fit"], ["f-wash", "wash"]]) {
    const set = $(id);
    set.classList.toggle("none-active", state[key].size === 0);
    set.querySelectorAll("[data-value]").forEach((b) => {
      const value = key === "waist" ? Number(b.dataset.value) : b.dataset.value;
      b.setAttribute("aria-pressed", String(state[key].has(value)));
    });
  }
  $("f-brand").querySelectorAll("input").forEach((i) => (i.checked = state.brand.has(i.value)));
  $("f-sold").checked = state.sold;
  const active = ["waist", "fit", "wash", "brand"].reduce((n, key) => n + state[key].size, 0) +
    [hMin, hMax, lMin, lMax].filter((v) => v != null).length + (state.sold ? 1 : 0);
  $("filters-open").textContent = active ? `Filters (${active})` : "Filters";
  $("filters-apply").textContent = `Show ${out.length} ${out.length === 1 ? "pair" : "pairs"}`;
  syncUrl();
}

function tally(fn) {
  const counts = new Map();
  for (const p of products) {
    const v = fn(p);
    if (v != null && v !== "") counts.set(v, (counts.get(v) || 0) + 1);
  }
  return counts;
}

function buildToggles(id, groupId, key, counts, label, order) {
  if (!counts.size) return;
  const entries = [...counts].sort(order);
  $(id).innerHTML = entries.map(([value, n]) => `
    <button class="toggle${key === "wash" ? " wash-toggle" : ""}" type="button" data-value="${esc(value)}" aria-pressed="false">${label(value, n)}</button>`).join("");
  $(id).addEventListener("click", (e) => {
    const btn = e.target.closest("[data-value]");
    if (!btn) return;
    const value = key === "waist" ? Number(btn.dataset.value) : btn.dataset.value;
    if (state[key].has(value)) state[key].delete(value);
    else state[key].add(value);
    render();
  });
  $(groupId).hidden = false;
}

function convertLengthInputs(unit) {
  for (const id of ["f-len-min", "f-len-max"]) {
    const v = num(id);
    if (v == null) continue;
    $(id).value = Math.round((unit === "in" ? v / CM_PER_IN : v * CM_PER_IN) * 10) / 10;
  }
  document.querySelector("[data-length-unit]").textContent = unit;
}

function clearAll() {
  for (const id of ["f-hip-min", "f-hip-max", "f-len-min", "f-len-max"]) $(id).value = "";
  state.sold = false;
  for (const key of ["waist", "fit", "wash", "brand"]) state[key].clear();
  render();
}

async function init() {
  bindUnitToggle(document);
  document.querySelector("[data-length-unit]").textContent = getUnit();

  if (slug) {
    const cat = (await getCategories()).find((c) => c.slug === slug);
    if (cat) {
      $("page-title").textContent = cat.name;
      document.querySelector(".crumbs").innerHTML =
        `<a href="/">Home</a><span>/</span><a href="/shop">Shop</a><span>/</span><span>${esc(cat.name)}</span>`;
    }
  }

  try {
    products = await api(slug ? `/api/products?category=${encodeURIComponent(slug)}` : "/api/products");
  } catch {
    $("result-count").textContent = "Could not load products. Refresh to try again.";
    return;
  }

  buildToggles("f-waist", "g-waist", "waist", tally(waistSize), (s) => sizeChip(s), (a, b) => a[0] - b[0]);
  buildToggles("f-fit", "g-fit", "fit", tally((p) => p.fit), (f, n) => fitTag(f).replace("</span>", `<span class="n num">${n}</span></span>`), (a, b) => a[0].localeCompare(b[0]));
  buildToggles("f-wash", "g-wash", "wash", tally((p) => p.wash), (w, n) => {
    const hex = washHex(w);
    return `<span class="wash"><i${hex ? ` style="background:${hex}"` : ""}></i>${esc(w)}<span class="n num">${n}</span></span>`;
  }, (a, b) => a[0].localeCompare(b[0]));

  const brands = tally((p) => p.brand);
  if (brands.size) {
    $("f-brand").innerHTML = [...brands].sort((a, b) => a[0].localeCompare(b[0])).map(([value, n]) => `
      <label class="check"><input type="checkbox" value="${esc(value)}"> ${esc(value)} <span class="n num">${n}</span></label>`).join("");
    $("f-brand").addEventListener("change", (e) => {
      if (e.target.checked) state.brand.add(e.target.value);
      else state.brand.delete(e.target.value);
      render();
    });
    $("g-brand").hidden = false;
  }

  $("f-sold").addEventListener("change", (e) => { state.sold = e.target.checked; render(); });
  for (const id of ["f-hip-min", "f-hip-max", "f-len-min", "f-len-max"]) $(id).addEventListener("input", render);
  $("sort").addEventListener("change", render);
  $("f-clear").addEventListener("click", clearAll);
  $("empty-clear").addEventListener("click", clearAll);

  document.addEventListener("unitchange", (e) => {
    convertLengthInputs(e.detail);
    refreshLengths($("grid"));
    render();
  });

  bindDrawer();
  render();
}

function bindDrawer() {
  const filters = $("filters");
  const opener = $("filters-open");
  const isOpen = () => filters.classList.contains("open");
  const set = (open) => {
    if (open === isOpen()) return;
    filters.classList.toggle("open", open);
    document.documentElement.classList.toggle("drawer-open", open);
    opener.setAttribute("aria-expanded", String(open));
    if (open) filters.scrollTop = 0;
    (open ? $("filters-close") : opener).focus({ preventScroll: true });
  };
  opener.addEventListener("click", () => set(true));
  for (const id of ["filters-close", "filters-apply", "filters-scrim"]) $(id).addEventListener("click", () => set(false));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") set(false); });
  matchMedia("(min-width: 901px)").addEventListener("change", (e) => { if (e.matches) set(false); });
}

init();
