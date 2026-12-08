// Generuje module/race-turn-data.mjs — obrót kucyka (5 póz + 3 lustrzane = 8 kątów) do Kreatora.
// Źródło: tools/src/stabzor-rotation-chart.svg — „MLP template SVG — rotation chart”, Stabzor (DeviantArt, 2012,
// oznaczone przez autora jako FREE). Uruchom: node tools/build-race-turn.mjs (wymaga Playwrighta do liczenia ramek).
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import fs from "node:fs";

const SRC = new URL("./src/stabzor-rotation-chart.svg", import.meta.url);
const OUT = new URL("../module/race-turn-data.mjs", import.meta.url);
const LAYERS = { front: "layer1", qfront: "layer3", side: "layer4", qback: "layer5", back: "layer6" };
const PAD = 6;

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent(fs.readFileSync(SRC, "utf8").replace(/<\?xml[^>]*>/, ""));
const raw = await page.evaluate(ids => {
  const out = {};
  for (const [key, id] of Object.entries(ids)) {
    const g = document.getElementById(id), bb = g.getBBox();
    out[key] = { bb: { x: bb.x, y: bb.y, w: bb.width, h: bb.height },
      paths: [...g.querySelectorAll("path")].map(p => ({ d: p.getAttribute("d"), style: p.getAttribute("style") ?? "", tf: p.getAttribute("transform") })) };
  }
  return out;
}, LAYERS);
await browser.close();

const cls = st => /fill:none/.test(st) ? "ln" : /fill:#777777/i.test(st) ? "far" : /fill:#aeaeae/i.test(st) ? "fl" : "ol";
const top = Math.min(...Object.values(raw).map(v => v.bb.y)) - PAD;
const bottom = Math.max(...Object.values(raw).map(v => v.bb.y + v.bb.h)) + PAD;
const W = Math.ceil(Math.max(...Object.values(raw).map(v => v.bb.w)) + 2 * PAD), H = Math.ceil(bottom - top);
const r = n => Math.round(n * 100) / 100;

const views = {};
for (const [key, v] of Object.entries(raw)) {
  const dx = r(W / 2 - (v.bb.x + v.bb.w / 2)), dy = r(-top);
  const sw = p => { const m = /stroke-width:([\d.]+)/.exec(p.style); return m ? r(+m[1]) : undefined; };
  views[key] = { tf: `translate(${dx},${dy})`, ps: v.paths.map(p => ({ c: cls(p.style), d: p.d, ...(p.tf ? { t: p.tf } : {}), ...(cls(p.style) === "ln" ? { w: sw(p) } : {}) })) };
}

fs.writeFileSync(OUT, `/**
 * Obrót kucyka do Kreatora: 5 póz z „MLP template SVG — rotation chart” autorstwa Stabzor
 * (DeviantArt, 2012, oznaczone przez autora jako FREE — wolno używać; zob. README).
 * Plik wygenerowany: node tools/build-race-turn.mjs — nie edytować ręcznie.
 * Klasy: fl — wypełnienie, far — dalsza strona, ol — obrys (kształt), ln — linia (stroke).
 */
export const TURN_BOX = { w: ${W}, h: ${H} };
export const TURN_VIEWS = ${JSON.stringify(views)};
`);
console.log("OK", W, H, Object.keys(views).join(" "));
