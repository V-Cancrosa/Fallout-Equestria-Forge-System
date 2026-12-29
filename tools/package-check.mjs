/** Sprawdza źródła, a z argumentem katalog rozpakowanego ZIP-a. Nie uruchamia kodu z paczki. */
import assert from "node:assert/strict";
import { readdirSync, readFileSync, lstatSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { init, parse } from "es-module-lexer";

const root = process.argv[2] ? resolve(process.argv[2]) : resolve(import.meta.dirname, "..");
function file(name, from = root) {
  const path = resolve(from, name);
  const r = relative(root, path);
  assert.ok(r && r !== ".." && !r.startsWith(".." + sep) && resolve(root, r) === path, name);
  const info = lstatSync(path);
  assert.ok(info.isFile() && info.size > 0, r);
  return path;
}
const read = path => readFileSync(path, "utf8");
const manifest = JSON.parse(read(file("system.json")));
assert.equal(manifest.id, "foe-rpg");
assert.ok(manifest.esmodules.length && manifest.styles.length);
const locales = manifest.languages.map(l => l.lang);
for (const lang of ["en", "pl"]) assert.ok(locales.includes(lang), lang);
for (const entry of manifest.languages) file(entry.path);
const dirs = ["module", "templates", "styles", "lang", "fonts", "icons", "data", "assets"];
if (process.argv[2]) {
  dirs.push("rules");
  assert.deepEqual(readdirSync(root).sort(), ["README.md", "system.json", ...dirs].sort());
  file("rules/pl.json");
}
const files = dirs.flatMap(dir => readdirSync(join(root, dir), { recursive: true, withFileTypes: true })
  .filter(e => !e.isDirectory()).map(e => file(e.name, e.parentPath)));
const all = new Set(files);
const json = files.filter(path => path.endsWith(".json"));
for (const path of json) {
  try { JSON.parse(read(path)); } catch (e) { throw new Error("Niepoprawny JSON " + relative(root, path), { cause: e }); }
}

await init;
const seen = new Set(), templates = new Set();
let imports = 0, dynamic = 0;
function visit(path) {
  if (seen.has(path)) return;
  assert.ok(all.has(path), "Import spoza paczki " + relative(root, path));
  seen.add(path);
  const src = read(path);
  for (const spec of parse(src, path)[0]) {
    if (spec.d === -2) continue; // import.meta
    if (!spec.n) { dynamic++; continue; }
    assert.match(spec.n, /^\.{1,2}\//, relative(root, path) + " → " + spec.n);
    imports++;
    visit(file(spec.n, dirname(path)));
  }
  // Karty używają stałej P, katalog ma pełną ścieżkę. Pomijamy szablony Foundry.
  const base = /const P = ["']systems\/foe-rpg\/(templates[^"']*)["']/.exec(src)?.[1];
  for (const [, ref] of src.matchAll(/template:\s*["'`]([^"'`]+\.hbs)["'`]/g)) {
    if (ref.startsWith("systems/foe-rpg/")) templates.add(file(ref.slice("systems/foe-rpg/".length)));
    if (ref.startsWith("${P}/")) {
      assert.ok(base, relative(root, path));
      templates.add(file(base + ref.slice(4)));
    }
  }
}
for (const name of manifest.esmodules) visit(file(name));
for (const style of manifest.styles) {
  const css = file(style);
  for (const match of read(css).matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*))\s*\)/gi)) {
    const ref = (match[1] ?? match[2] ?? match[3]).trim();
    if (/^(?:data:|https?:|#)/i.test(ref)) continue;
    file(ref.split(/[?#]/)[0], dirname(css));
  }
}
const extra = files.filter(p => p.endsWith(".mjs") && !seen.has(p));
if (extra.length) console.warn("Poza grafem importów (do przeglądu)", extra.map(p => relative(root, p)));
if (dynamic) console.warn("Importy z wyliczoną ścieżką do sprawdzenia ręcznie", dynamic);
console.log(`Paczka ${manifest.version} OK · ${seen.size} modułów · ${imports} importów · ${templates.size} szablonów · ${json.length} plików JSON`);
