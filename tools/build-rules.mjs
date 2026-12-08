#!/usr/bin/env node
/**
 * Buduje treść okna zasad PipBucka (rules/pl.json) z plików Markdown w packs-src/rules/pl/ (źródła nie trafiają do
 * paczki systemu). Zasady nie są już kompendium (pakietem dzienników) — okno czyta ten plik wprost.
 *   # Nazwa rozdziału {#klucz}      — rozdział
 *   ## Tytuł strony {#klucz}        — strona
 *   [[walka/sats]], [[sats|tekst]]  — link do innej strony (bez „/” — w tym samym rozdziale)
 * Sprawdza też, czy każdy link „?” z szablonów ({{rule "…"}}) i kodu (ruleLink("…")) ma swoją stronę.
 * Użycie: npm ci && node tools/build-rules.mjs [--check]   (--check: tylko sprawdzenie, bez zapisu)
 */
import fs from "node:fs";
import path from "node:path";
import url from "node:url";

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "packs-src/rules/pl");
const DEST = path.join(ROOT, "rules/pl.json");
const KEY = /^[a-z0-9-]+$/;

/** Markdown → [{ key, name, pages: [{ key, name, md }] }]; błędy formatu przerywają budowanie. */
export function parseRules(files) {
  const journals = [];
  let journal = null, page = null;
  for (const file of files) {
    const lines = fs.readFileSync(file, "utf8").split("\n");
    lines.forEach((line, i) => {
      const where = `${path.relative(ROOT, file)}:${i + 1}`;
      const h = line.match(/^(#{1,2}) (.+?) \{#([^}]+)\}\s*$/);
      if (h && h[1] === "#") {
        if (!KEY.test(h[3])) throw new Error(`${where}: zły klucz dziennika „${h[3]}”`);
        journals.push(journal = { key: h[3], name: h[2], pages: [] });
        page = null;
      } else if (h) {
        if (!journal) throw new Error(`${where}: strona przed nagłówkiem dziennika`);
        if (!KEY.test(h[3])) throw new Error(`${where}: zły klucz strony „${h[3]}”`);
        journal.pages.push(page = { key: `${journal.key}/${h[3]}`, name: h[2], md: "" });
      } else if (/^#{1,2} /.test(line)) {
        throw new Error(`${where}: nagłówek # i ## musi mieć klucz {#…}`);
      } else if (page) {
        page.md += `${line}\n`;
      } else if (line.trim()) {
        throw new Error(`${where}: tekst poza stroną`);
      }
    });
  }
  const keys = new Set();
  for (const k of journals.flatMap(j => [j.key, ...j.pages.map(p => p.key)])) {
    if (keys.has(k)) throw new Error(`Powtórzony klucz „${k}”`);
    keys.add(k);
  }
  return journals;
}

/** Wszystkie klucze stron („combat/sats”). */
export const pageKeys = journals => new Set(journals.flatMap(j => j.pages.map(p => p.key)));

/** Linki „?” użyte w szablonach i kodzie: [{ key, where }]. */
export function usedRuleKeys() {
  const out = [];
  const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
  const scan = (file, re) => fs.readFileSync(file, "utf8").split("\n").forEach((line, i) => {
    for (const m of line.matchAll(re)) out.push({ key: m[1], where: `${path.relative(ROOT, file)}:${i + 1}` });
  });
  for (const f of walk(path.join(ROOT, "templates")).filter(f => f.endsWith(".hbs"))) scan(f, /\{\{rule\s+"([^"]+)"/g);
  for (const f of walk(path.join(ROOT, "module")).filter(f => f.endsWith(".mjs"))) scan(f, /ruleLink\(\s*"([^"]+)"/g);
  return out;
}

/** Strona Markdown → HTML; [[…]] zamienia na linki do stron okna (błąd, gdy strona nie istnieje). */
export function pageHtml(page, journals, marked) {
  const names = new Map(journals.flatMap(j => j.pages.map(p => [p.key, p.name])));
  const links = [];
  const md = page.md.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, target, label) => {
    const key = target.includes("/") ? target : `${page.key.split("/")[0]}/${target}`;
    if (!names.has(key)) throw new Error(`${page.key}: link do nieistniejącej strony „${target}”`);
    links.push(`<a class="rules-link" data-page="${key}">${label ?? names.get(key)}</a>`);
    return `\u0000${links.length - 1}\u0000`;
  });
  return marked.parse(md.trim(), { gfm: true, async: false })
    .replace(/\u0000(\d+)\u0000/g, (_, i) => links[Number(i)])
    .trim();
}

/** Treść okna: [{ key, name, pages: [{ key, name, html }] }]. */
export const buildRules = (journals, marked) =>
  journals.map(j => ({ key: j.key, name: j.name, pages: j.pages.map(p => ({ key: p.key, name: p.name, html: pageHtml(p, journals, marked) })) }));

async function main() {
  const files = fs.readdirSync(SRC).filter(f => f.endsWith(".md")).sort().map(f => path.join(SRC, f));
  const journals = parseRules(files);
  const known = pageKeys(journals);
  const missing = usedRuleKeys().filter(u => !known.has(u.key));
  if (missing.length) throw new Error(`Linki „?” bez strony:\n${missing.map(m => `  ${m.where}: ${m.key}`).join("\n")}`);
  const { marked } = await import("marked");
  const rules = buildRules(journals, marked);
  const count = `${rules.length} rozdziałów, ${rules.reduce((n, c) => n + c.pages.length, 0)} stron`;
  if (process.argv.includes("--check")) return console.log(`Zasady OK: ${count}.`);
  fs.mkdirSync(path.dirname(DEST), { recursive: true });
  fs.writeFileSync(DEST, JSON.stringify(rules));
  console.log(`Zbudowano ${path.relative(ROOT, DEST)}: ${count}.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === url.fileURLToPath(import.meta.url)) {
  main().catch(err => { console.error(err.message ?? err); process.exit(1); });
}
