const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const ARROWS = {
  left: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 6-6 6 6 6"/></svg>',
  right: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg>',
};

export function reveal() {
  if (reduced() || !("IntersectionObserver" in window)) return;
  const targets = document.querySelectorAll(
    ".section > .wrap > *, .shop-layout > section, .cart-layout > *, .notfound > *"
  );
  if (!targets.length) return;
  document.documentElement.classList.add("fx");
  const seen = new Map();
  const io = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("in");
      io.unobserve(entry.target);
    }
  }, { threshold: 0.06, rootMargin: "0px 0px -6% 0px" });
  targets.forEach((el) => {
    const n = seen.get(el.parentElement) || 0;
    seen.set(el.parentElement, n + 1);
    el.dataset.reveal = "";
    el.style.setProperty("--d", `${Math.min(n, 4) * 80}ms`);
    io.observe(el);
  });
}

const HOOK = '<svg class="hang-hook" viewBox="0 0 40 34" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" aria-hidden="true"><path d="M11 13A9.5 9.5 0 1 1 29.5 11C29.5 19 20 18 20 27v6"/></svg>'
  + '<svg class="hang-arms" viewBox="0 0 100 20" preserveAspectRatio="none" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 19 50 2l47 17" vector-effect="non-scaling-stroke"/></svg>';
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function rack(root, items) {
  if (!root || !items.length) return false;
  const list = items.slice(0, 10);
  root.className = list.some((item) => item.cut) ? "rack has-cuts" : "rack";
  root.setAttribute("role", "group");
  root.setAttribute("aria-label", "Pairs in stock");
  root.innerHTML = `
    <div class="rack-shelf" aria-hidden="true"><i></i><i></i></div>
    <div class="rack-rod" aria-hidden="true"></div>
    <div class="rack-rail">
      ${list.map((item) => `
        <a class="hang${item.cut ? " is-cut" : ""}" href="${esc(item.href)}" draggable="false"${item.cut ? ` style="--waist:${clamp(Number(item.cut.waist) || 0.8, 0.45, 1)};--ar:${Number(item.cut.w) || 1} / ${Number(item.cut.h) || 2}"` : ""}>
          <span class="hang-swing">${HOOK}<span class="hang-bar"></span>${item.cut
            ? `<span class="hang-jeans"><img src="${esc(item.cut.src)}" alt="" draggable="false"></span>`
            : `<span class="hang-photo"><img src="${esc(item.img)}" alt="" draggable="false"></span>`}</span>
          <span class="hang-name">${esc(item.name)}</span>
          <span class="hang-meta">${item.chip || ""}<span class="num">${esc(item.price)}</span></span>
        </a>`).join("")}
    </div>
    <div class="rack-nav">
      <button class="round-btn" type="button" data-dir="-1" aria-label="Previous pairs">${ARROWS.left}</button>
      <button class="round-btn" type="button" data-dir="1" aria-label="More pairs">${ARROWS.right}</button>
    </div>`;

  const rail = root.querySelector(".rack-rail");
  const nav = [...root.querySelectorAll("[data-dir]")];
  const still = reduced();

  const syncNav = () => {
    const max = rail.scrollWidth - rail.clientWidth;
    root.classList.toggle("fits", max < 4);
    nav[0].disabled = rail.scrollLeft < 4;
    nav[1].disabled = rail.scrollLeft > max - 4;
  };
  nav.forEach((btn) => btn.addEventListener("click", () => {
    rail.scrollBy({ left: Number(btn.dataset.dir) * rail.clientWidth * 0.7, behavior: still ? "auto" : "smooth" });
  }));
  rail.addEventListener("scroll", syncNav, { passive: true });
  window.addEventListener("resize", syncNav);
  syncNav();

  let drag = null;
  let dragged = false;
  rail.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    drag = { x: e.clientX, left: rail.scrollLeft, moved: false };
  });
  window.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) < 6) return;
    drag.moved = true;
    rail.classList.add("dragging");
    rail.scrollLeft = drag.left - dx;
  });
  window.addEventListener("pointerup", () => {
    if (!drag) return;
    dragged = drag.moved;
    drag = null;
    rail.classList.remove("dragging");
    setTimeout(() => { dragged = false; }, 0);
  });
  rail.addEventListener("click", (e) => { if (dragged) e.preventDefault(); }, true);
  rail.addEventListener("dragstart", (e) => e.preventDefault());

  if (still || !("IntersectionObserver" in window)) return true;

  const STIFF = 15;
  const DAMP = 1.5;
  const swings = [...root.querySelectorAll(".hang-swing")].map((el, i) => ({
    el,
    a: (i % 2 ? 1 : -1) * (3.5 + (i % 3) * 1.4),
    v: 0,
    phase: i * 1.9,
    rate: 0.5 + (i % 4) * 0.07,
    give: 0.8 + (i % 3) * 0.2,
  }));
  swings.forEach((s) => { s.el.style.transform = `rotate(${s.a.toFixed(2)}deg)`; });

  rail.addEventListener("pointermove", (e) => {
    if (drag || e.pointerType !== "mouse") return;
    const hang = e.target.closest(".hang");
    if (!hang) return;
    const s = swings[[...rail.children].indexOf(hang)];
    if (s) s.v = clamp(s.v - e.movementX * 1.1, -70, 70);
  });

  let raf = 0;
  let prev = 0;
  let clock = 0;
  let left = rail.scrollLeft;
  let drift = 0;
  let seen = false;

  const frame = (now) => {
    const dt = Math.min(0.05, Math.max(0.001, (now - prev) / 1000));
    prev = now;
    clock += dt;
    const speed = (rail.scrollLeft - left) / dt;
    left = rail.scrollLeft;
    drift += (speed - drift) * Math.min(1, dt * 9);
    const lean = clamp(-drift * 0.007, -9, 9);
    for (const s of swings) {
      const rest = lean * s.give + Math.sin(clock * s.rate + s.phase) * 1.3;
      s.v += (-STIFF * (s.a - rest) - DAMP * s.v) * dt;
      s.a = clamp(s.a + s.v * dt, -13, 13);
      s.el.style.transform = `rotate(${s.a.toFixed(2)}deg)`;
    }
    raf = requestAnimationFrame(frame);
  };
  const run = () => {
    if (raf || !seen || document.hidden) return;
    prev = performance.now();
    left = rail.scrollLeft;
    raf = requestAnimationFrame(frame);
  };
  const stop = () => {
    cancelAnimationFrame(raf);
    raf = 0;
  };
  new IntersectionObserver(([entry]) => {
    seen = entry.isIntersecting;
    if (seen) run(); else stop();
  }).observe(root);
  document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); else run(); });
  return true;
}
