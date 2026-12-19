/**
 * Pobiera z serwera Łącznościówki (cloudflare/lacznosc) najlepsze propozycje tłumaczeń i zapisuje
 * tlumaczenia/<język>.json ({ "angielski klucz": "tłumaczenie" }) oraz PODSUMOWANIE.md (opis zbiorczego PR).
 * Pomija klucze, których nie ma już w lang/pl.mjs. Nie dotyka lang/pl.mjs.
 *
 *   node tools/pull-community-lang.mjs https://foe-lacznosc.vulpescancrosa.workers.dev tlumaczenia
 *
 * Uruchamia go .github/workflows/tlumaczenia.yml.
 */
import { writeFileSync, mkdirSync, readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const [api, outDir = "tlumaczenia"] = process.argv.slice(2);
if (!api) { console.error("Podaj adres serwera."); process.exit(1); }
const ROOT = resolve(import.meta.dirname, "..");
const keys = new Set(Object.keys((await import(pathToFileURL(resolve(ROOT, "lang/pl.mjs")).href)).default));
const out = resolve(ROOT, outDir);
mkdirSync(out, { recursive: true });

const meta = await (await fetch(`${api}/api/stats`)).json();
const rows = [];
for (const lang of meta.langs) {
  const r = await fetch(`${api}/api/export?lang=${lang}`);
  if (!r.ok) throw new Error(`${lang}: ${r.status}`);
  const items = (await r.json()).items.filter(i => keys.has(i.skey));
  const file = resolve(out, `${lang}.json`);
  if (!items.length && !existsSync(file)) continue;
  const before = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
  const data = Object.fromEntries(items.map(i => [i.skey, i.text]));
  const changed = Object.keys(data).filter(k => before[k] !== data[k]).length;
  writeFileSync(file, JSON.stringify(data, null, 1) + "\n");
  rows.push(`| ${lang} | ${items.length} / ${keys.size} | ${Math.floor(items.length / keys.size * 1000) / 10}% | ${changed} |`);
}
writeFileSync(resolve(out, "PODSUMOWANIE.md"), [
  "Zbiorcze tłumaczenia wysłane przez odwiedzających stronę (Łącznościówka). Na każdy tekst wersja z największą liczbą głosów.",
  "",
  "| język | teksty | pokrycie | nowe/zmienione |",
  "|---|---|---|---|",
  ...rows,
  "",
  "Folder tlumaczenia/ leży poza paczką systemu (nie wymaga wydania). System jeszcze go nie wczytuje (obsługuje en i pl); to zbiór do przejrzenia i późniejszego włączenia.",
  "",
].join("\n"));
console.log(rows.join("\n") || "Brak propozycji.");
