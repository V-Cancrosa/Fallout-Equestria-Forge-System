/**
 * Teksty do terminala tłumacza w Łącznościówce (pages/, #lacznosc).
 * Czyta lang/pl.mjs (klucz = angielski tekst z kodu, wartość = polski) i zapisuje JSON:
 *   { n, files: ["module/foe.mjs", …], items: [[klucz, polski, nrPliku, rodzaj], …] }
 * rodzaj: 0 zwykły, 1 liczba mnoga (klucz "jedna|wiele"), 2 kontekst (klucz "shot|Left foreleg").
 * Nr pliku bierze się z komentarzy "// ---- module/…" w lang/pl.mjs: podpowiedź, gdzie tekst się pojawia.
 *
 *   node tools/build-pages-strings.mjs _site/tlumaczenia/zrodlo.json
 *
 * Uruchamia go .github/workflows/pages.yml. Serwer (cloudflare/lacznosc) przyjmuje tylko klucze z tego pliku.
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = resolve(import.meta.dirname, "..");
const out = process.argv[2] ?? resolve(ROOT, "pages/tlumaczenia/zrodlo.json");
const src = resolve(ROOT, "lang/pl.mjs");
const dict = (await import(pathToFileURL(src).href)).default;

// klucz → plik, z komentarzy sekcji
const where = new Map();
const files = ["system"];
let cur = 0;
for (const line of readFileSync(src, "utf8").split("\n")) {
  const sec = line.match(/^\s*\/\/\s*-{3,}\s*(\S.*?)\s*$/);
  if (sec) { cur = files.push(sec[1]) - 1; continue; }
  const m = line.match(/^\s*("(?:[^"\\]|\\.)*")\s*:/);
  if (m) { try { where.set(JSON.parse(m[1]), cur); } catch { /* pomiń */ } }
}

const items = Object.entries(dict).map(([k, v]) => {
  const kind = Array.isArray(v) ? 1 : /^[a-z]+\|/.test(k) ? 2 : 0;
  return [k, Array.isArray(v) ? v.join(" / ") : String(v), where.get(k) ?? 0, kind];
});
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify({ n: items.length, files, items }));
console.log(`${items.length} tekstów, ${files.length} plików → ${out}`);
