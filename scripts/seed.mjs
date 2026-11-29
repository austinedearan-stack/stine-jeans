import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : fallback;
}

async function devVar(name) {
  if (process.env[name]) return process.env[name];
  const file = path.join(root, ".dev.vars");
  if (!existsSync(file)) return undefined;
  const line = (await readFile(file, "utf8")).split(/\r?\n/).find((l) => l.startsWith(`${name}=`));
  return line?.slice(name.length + 1).replace(/^"|"$/g, "");
}

const BASE = arg("url", "http://localhost:8787").replace(/\/$/, "");
const DIR = arg("dir", path.join(process.env.USERPROFILE || "", "OneDrive", "Pictures", "jeans"));
const PRICE = 750;

const PRODUCTS = [
  { name: "Bootcut Jeans", brand: "", fit: "Bootcut", wash: "Mid blue", length_cm: 102, waist_flat_cm: 39, hip_flat_cm: 48,
    files: ["10BOOTCUT L102 W39 H48 FRONT .jpeg", "10BOOTCUT L102 W39 H48 BACK.jpeg"] },
  { name: "Bootcut Jeans", brand: "", fit: "Bootcut", wash: "Mid blue", length_cm: 85, waist_flat_cm: 39, hip_flat_cm: 44,
    files: ["11BOOTCUT L85 W39 H44 FRONT.jpeg", "11BOOTCUT L85 W39 H44 BACK.jpeg"] },
  { name: "Aeropostale Jeans", brand: "Aeropostale", wash: "Mid blue", length_cm: 89, waist_flat_cm: 40, hip_flat_cm: 44,
    files: ["AEROPOSTEL L89 W40 H44 FRONT .jpeg", "AEROPOSTEL L89 W40 H44.jpeg"] },
  { name: "Chaps Jeans", brand: "Chaps", wash: "Dark blue", length_cm: 88, waist_flat_cm: 37, hip_flat_cm: 42,
    files: ["CHAPS L 88 W37 H42 FRONT .jpeg", "CHAPS L 88 W37 H42 FRONT 1 .jpeg"] },
  { name: "Cruel Girl Jeans", brand: "Cruel Girl", wash: "Light blue", length_cm: 85, waist_flat_cm: 36, hip_flat_cm: 44,
    files: ["CRUELGIRL L85 W36 H44 FRONT .jpeg", "CRUELGIRL L85 W36 H44 BACK.jpeg"] },
  { name: "Diesel Industry Jeans", brand: "Diesel Industry", length_cm: 95, waist_flat_cm: 38, hip_flat_cm: 40,
    files: ["DIESEL INDUSTRY L95 W38 H40 FRONT.jpeg", "DIESEL INDUSTRY L95 W38 H40 BACK.jpeg"] },
  { name: "Pfeffinger Jeans", brand: "Pfeffinger", wash: "Light blue", length_cm: 97, waist_flat_cm: 40, hip_flat_cm: 46,
    files: ["PFEFFINGER L97 W40 H46 FONT.jpeg", "PFEFFINGER L97 W40 H46 BACK.jpeg"] },
  { name: "Staff and Co Jeans", brand: "Staff and Co", wash: "Mid blue", length_cm: 102, waist_flat_cm: 40, hip_flat_cm: 46,
    files: ["STAFF AND CO L102 W40 H46 FRONT.jpeg", "STAFF AND CO L102 W40 H46 BACK .jpeg", "STAFF AND COO L102 W40 H46 BACK .jpeg"] },
  { name: "Volcom Jeans", brand: "Volcom", wash: "Mid blue", length_cm: 96, waist_flat_cm: 36, hip_flat_cm: 48,
    files: ["volcom L96 W36 H48 FRONT.jpeg", "volcom L96 W36 H48 BACK.jpeg"] },
  { name: "Z. Cavaricci Jeans", brand: "Z. Cavaricci", wash: "Light blue", length_cm: 85, waist_flat_cm: 40, hip_flat_cm: 48,
    files: ["Z cavaricci L85 W40 H48 back .jpeg"] },
];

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
  const password = await devVar("ADMIN_PASSWORD");
  if (!password) throw new Error("ADMIN_PASSWORD not found in environment or .dev.vars");
  if (!existsSync(DIR)) throw new Error(`Photo folder not found: ${DIR}`);

  const login = await fetch(`${BASE}/api/admin/login`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: BASE },
    body: JSON.stringify({ password }),
  });
  if (!login.ok) throw new Error(`Login failed: ${(await login.json()).error}`);
  const cookie = login.headers.get("set-cookie").split(";")[0];
  const headers = { cookie, origin: BASE };

  const categories = await (await fetch(`${BASE}/api/admin/categories`, { headers })).json();
  const jeans = categories.find((c) => c.slug === "jeans");
  if (!jeans) throw new Error("Jeans category missing. Run the database migration first.");

  const existing = await (await fetch(`${BASE}/api/admin/products`, { headers })).json();
  const key = (p) => `${p.name}|${p.length_cm}|${p.waist_flat_cm}|${p.hip_flat_cm}`;
  const have = new Set(existing.map(key));

  for (const item of [...PRODUCTS].reverse()) {
    if (have.has(key(item))) {
      console.log(`skip    ${item.name} L${item.length_cm}`);
      continue;
    }
    const { files, ...fields } = item;
    const res = await fetch(`${BASE}/api/admin/products`, {
      method: "POST",
      headers: { ...headers, "content-type": "application/json" },
      body: JSON.stringify({ ...fields, category_id: jeans.id, price: PRICE, in_stock: true, published: true }),
    });
    const product = await res.json();
    if (!res.ok) throw new Error(`Create failed for ${item.name}: ${product.error}`);

    for (const file of files) {
      const buf = await readFile(path.join(DIR, file));
      const size = jpegSize(buf) || {};
      const form = new FormData();
      form.append("file", new Blob([buf], { type: "image/jpeg" }), "photo.jpg");
      if (size.width) {
        form.append("width", String(size.width));
        form.append("height", String(size.height));
      }
      const up = await fetch(`${BASE}/api/admin/products/${product.id}/images`, { method: "POST", headers, body: form });
      if (!up.ok) throw new Error(`Upload failed for ${file}: ${(await up.json()).error}`);
    }
    console.log(`added   ${item.name} L${item.length_cm} (${files.length} photos)`);
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
