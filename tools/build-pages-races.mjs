/**
 * Rasy do wydruku terminala na stronie (pages/): czyta RACES z module/creation-data.mjs — tych samych danych,
 * z których korzysta kreator postaci — i zapisuje je po angielsku i po polsku do JSON-a.
 * Dzięki temu strona nie trzyma własnej kopii zasad: zmiana ras w systemie trafia na stronę przy następnej publikacji.
 * Pomija rasę „other” (ręczną) i zebry (do Stajni ich nie wpuszczamy — tak chce fabuła strony).
 *
 *   node tools/build-pages-races.mjs _site/races.json
 *
 * Uruchamia go .github/workflows/pages.yml.
 */
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = resolve(import.meta.dirname, "..");
const out = process.argv[2] ?? resolve(ROOT, "pages/races.json");

// Atrapa Foundry: moduły z danymi czytają ją tylko przy imporcie.
function deep(name = "mock") {
  const fn = function () {};
  return new Proxy(fn, {
    get(target, p) {
      if (p === "prototype") return target.prototype;
      if (p === Symbol.toPrimitive) return () => name;
      if (p === Symbol.iterator) return function* () {};
      if (p === "then") return undefined;
      if (!(p in target)) target[p] = deep(`${name}.${String(p)}`);
      return target[p];
    },
    apply() { return deep(`${name}()`); },
    construct() { return deep(`new ${name}`); }
  });
}
let LANG = "en";
globalThis.foundry = deep("foundry");
globalThis.Hooks = deep("Hooks");
globalThis.CONFIG = deep("CONFIG");
globalThis.ui = deep("ui");
globalThis.game = { settings: { get: () => LANG }, i18n: { lang: "en" } };

const { RACES } = await import(pathToFileURL(resolve(ROOT, "module/creation-data.mjs")).href);
const SKIP = new Set(["zebra", "other"]);
const races = [];
for (const key of Object.keys(RACES)) {
  if (SKIP.has(key)) continue;
  const row = { key };
  for (const l of ["en", "pl"]) {
    LANG = l;
    const r = RACES[key];
    row[l] = { label: r.label, desc: r.desc, notes: r.notes ?? [] };
  }
  races.push(row);
}
writeFileSync(out, JSON.stringify({ races }, null, 1));
console.log(`${races.length} ras → ${out}`);
