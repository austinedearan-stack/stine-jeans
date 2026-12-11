import { spawn } from "node:child_process";
import { writeFile, readFile, mkdir } from "node:fs/promises";
import path from "node:path";
import os from "node:os";

const [outDir, specFile] = process.argv.slice(2);
const spec = JSON.parse(await readFile(specFile, "utf8"));
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const PORT = 9333 + Math.floor(Math.random() * 200);
const profile = path.join(os.tmpdir(), "stine-phone-shots-" + PORT);
await mkdir(outDir, { recursive: true });

const edge = spawn(EDGE, ["--headless=new", "--disable-gpu", "--no-first-run", "--hide-scrollbars", `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForBrowser() {
  for (let i = 0; i < 60; i++) {
    try { return await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json(); } catch { await sleep(250); }
  }
  throw new Error("browser did not start");
}

function connect(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    let id = 0;
    const pending = new Map();
    ws.onmessage = (e) => {
      const msg = JSON.parse(e.data);
      if (msg.id && pending.has(msg.id)) {
        const { res, rej } = pending.get(msg.id);
        pending.delete(msg.id);
        msg.error ? rej(new Error(msg.error.message)) : res(msg.result);
      }
    };
    ws.onopen = () => resolve({
      send: (method, params = {}) => new Promise((res, rej) => { pending.set(++id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); }),
      close: () => ws.close(),
    });
    ws.onerror = reject;
  });
}

await waitForBrowser();
const report = [];
try {
  for (const shot of spec) {
    const width = shot.width || 390, height = shot.height || 844;
    const target = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: "PUT" })).json();
    const cdp = await connect(target.webSocketDebuggerUrl);
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    await cdp.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: shot.scale || 1, mobile: width < 700 });
    if (width < 700) await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true });
    if (shot.motion !== true) await cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
    const store = { ...(shot.theme ? { "stine-theme": shot.theme } : {}), ...(shot.cart ? { "stine-cart": JSON.stringify(shot.cart) } : {}), ...(shot.store || {}) };
    await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: `try{${Object.entries(store).map(([k, v]) => `localStorage.setItem(${JSON.stringify(k)},${JSON.stringify(v)});`).join("")}}catch(e){}` });
    await cdp.send("Page.navigate", { url: shot.url });
    await sleep(shot.wait || 2500);
    const run = async (expression) => (await cdp.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result?.value;
    for (const step of shot.steps || []) {
      if (step.click) await run(`document.querySelector(${JSON.stringify(step.click)})?.click()`);
      if (step.eval) await run(step.eval);
      if (step.scroll != null) await run(`window.scrollTo(0, ${step.scroll})`);
      await sleep(step.wait || 500);
    }
    const info = await run(`(() => {
      const vw = document.documentElement.clientWidth;
      const wide = [];
      for (const el of document.querySelectorAll("body *")) {
        const r = el.getBoundingClientRect();
        if (r.width && (r.right > vw + 1 || r.left < -1)) {
          const cs = getComputedStyle(el);
          if (cs.position === "fixed" && cs.transform !== "none") continue;
          wide.push((el.tagName.toLowerCase() + (el.id ? "#" + el.id : "") + (el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\\s+/).join(".") : "")) + " [" + Math.round(r.left) + ".." + Math.round(r.right) + "]");
        }
      }
      const small = [];
      for (const el of document.querySelectorAll("a, button, input, select")) {
        const r = el.getBoundingClientRect();
        if (r.width && r.height && (r.height < 36 || r.width < 36) && getComputedStyle(el).visibility !== "hidden") small.push((el.tagName.toLowerCase() + (el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\\s+/).join(".") : "") + (el.id ? "#" + el.id : "")) + " " + Math.round(r.width) + "x" + Math.round(r.height));
      }
      return { vw, scrollW: document.documentElement.scrollWidth, bodyScrollW: document.body.scrollWidth, pageH: document.documentElement.scrollHeight, wide: [...new Set(wide)].slice(0, 25), small: [...new Set(small)].slice(0, 40) };
    })()`);
    report.push({ name: shot.name, ...info });
    const pageH = shot.full === false ? height : Math.min(info.pageH, shot.maxH || 9000);
    const seg = shot.seg || 1500;
    const parts = [];
    for (let y = 0, n = 0; y < pageH; y += seg, n++) {
      const h = Math.min(seg, pageH - y);
      const clip = shot.full === false ? undefined : { x: 0, y, width, height: h, scale: 1 };
      const { data } = await cdp.send("Page.captureScreenshot", { format: "png", ...(clip ? { clip, captureBeyondViewport: true } : {}) });
      const file = path.join(outDir, `${shot.name}_${n}.png`);
      await writeFile(file, Buffer.from(data, "base64"));
      parts.push(file);
      if (shot.full === false) break;
    }
    await cdp.send("Page.close").catch(() => {});
    cdp.close();
    console.log(shot.name, parts.length, "part(s)");
  }
} finally {
  edge.kill();
  await writeFile(path.join(outDir, "report.json"), JSON.stringify(report, null, 1));
}
