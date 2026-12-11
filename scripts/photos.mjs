import { readFile, readdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : fallback;
}

const BASE = arg("url", "http://localhost:8787").replace(/\/$/, "");
const DIR = arg("dir", path.join(process.env.USERPROFILE || "", "OneDrive", "Pictures", "jeans", "edited", "site-ready"));
const DRY = process.argv.includes("--dry");
const LOCAL = /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(BASE);

async function password() {
  if (process.env.ADMIN_PASSWORD) return process.env.ADMIN_PASSWORD;
  const file = path.join(root, ".dev.vars");
  if (!existsSync(file)) return undefined;
  const name = LOCAL ? "ADMIN_PASSWORD" : "LIVE_ADMIN_PASSWORD";
  const line = (await readFile(file, "utf8")).split(/\r?\n/).find((l) => l.startsWith(`${name}=`));
  return line?.slice(name.length + 1).replace(/^"|"$/g, "");
}

function jpegSize(buf) {
  let i = 2;
  while (i < buf.length) {
    if (buf[i] !== 0xff) return null;
    const marker = buf[i + 1];
    const len = buf.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
    }
    i += 2 + len;
  }
  return null;
}

async function main() {
  const pass = await password();
  if (!pass) {
    throw new Error(LOCAL
      ? "ADMIN_PASSWORD not found in environment or .dev.vars"
      : "Set ADMIN_PASSWORD in the environment, or LIVE_ADMIN_PASSWORD in .dev.vars, to the live admin password");
  }
  if (!existsSync(path.join(DIR, "full"))) throw new Error(`Photo folder not found: ${path.join(DIR, "full")}`);

  const groups = new Map();
  for (const file of (await readdir(path.join(DIR, "full"))).sort()) {
    const m = file.match(/^([a-z0-9-]+)__(\d+)\.jpe?g$/);
    if (!m) continue;
    if (!groups.has(m[1])) groups.set(m[1], []);
    groups.get(m[1]).push(file);
  }
  if (!groups.size) throw new Error(`No files named <product-slug>__<n>.jpg in ${path.join(DIR, "full")}`);

  const login = await fetch(`${BASE}/api/admin/login`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: BASE },
    body: JSON.stringify({ password: pass }),
  });
  if (!login.ok) throw new Error(`Login failed: ${(await login.json().catch(() => ({}))).error}`);
  const cookie = login.headers.get("set-cookie").split(";")[0];
  const headers = { cookie, origin: BASE };

  const products = await (await fetch(`${BASE}/api/admin/products`, { headers })).json();
  const bySlug = new Map(products.map((p) => [p.slug, p]));
  const missing = [...groups.keys()].filter((slug) => !bySlug.has(slug));
  if (missing.length) throw new Error(`No product with slug: ${missing.join(", ")}`);

  for (const [slug, files] of groups) {
    const product = bySlug.get(slug);
    const oldIds = product.images.map((img) => img.id);
    if (DRY) {
      console.log(`would replace ${slug}: ${oldIds.length} old, ${files.length} new`);
      continue;
    }
    const newIds = [];
    for (const file of files) {
      const full = await readFile(path.join(DIR, "full", file));
      const size = jpegSize(full) || {};
      const form = new FormData();
      form.append("file", new Blob([full], { type: "image/jpeg" }), "photo.jpg");
      const thumbFile = path.join(DIR, "thumb", file);
      if (existsSync(thumbFile)) form.append("thumb", new Blob([await readFile(thumbFile)], { type: "image/jpeg" }), "thumb.jpg");
      if (size.width) {
        form.append("width", String(size.width));
        form.append("height", String(size.height));
      }
      const up = await fetch(`${BASE}/api/admin/products/${product.id}/images`, { method: "POST", headers, body: form });
      const body = await up.json().catch(() => ({}));
      if (!up.ok) throw new Error(`Upload failed for ${file}: ${body.error}`);
      newIds.push(body.id);
    }
    const order = await fetch(`${BASE}/api/admin/products/${product.id}/images/order`, {
      method: "PUT",
      headers: { ...headers, "content-type": "application/json" },
      body: JSON.stringify({ ids: [...newIds, ...oldIds] }),
    });
    if (!order.ok) throw new Error(`Reorder failed for ${slug}`);
    for (const id of oldIds) {
      const del = await fetch(`${BASE}/api/admin/images/${id}`, { method: "DELETE", headers });
      if (!del.ok) throw new Error(`Could not delete old photo ${id} of ${slug}`);
    }
    console.log(`replaced ${slug}: ${oldIds.length} old removed, ${newIds.length} new`);
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
