#!/usr/bin/env node
/**
 * Sprawdzenie zasad edycji 1.23 (module/edition.mjs) bez Foundry — czyste funkcje i dane z data/.
 *   node tools/edition-check.mjs
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import url from "node:url";

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), "..");
let edition = "1.23";
globalThis.game = { settings: { get: (ns, key) => (key === "rulesEdition" ? edition : undefined) } };
const E = await import(url.pathToFileURL(path.join(ROOT, "module/edition.mjs")).href);
const data = name => JSON.parse(fs.readFileSync(path.join(ROOT, "data", name), "utf8"));
let n = 0;
const ok = (name, fn) => { fn(); n++; console.log(`ok  ${name}`); };

ok("edycja: 1.23 włączona, 1.22 wyłączona", () => {
  assert.equal(E.is123(), true);
  edition = "1.22"; assert.equal(E.is123(), false); edition = "1.23";
});

ok("punkt tymczasowy = +5, wyjątki ×10", () => {
  assert.equal(E.tempBonus({ value: 1, source: "Leather Vest" }), 5);
  assert.equal(E.tempBonus({ value: -2, source: "Jet" }), -10);
  assert.equal(E.tempBonus({ value: 1, source: "Dressed for Success" }), 10);
  assert.equal(E.tempBonus({ value: 1, source: "Rad Sight" }), 10);
});

ok("premie się nie sumują (s. 68)", () => {
  assert.deepEqual(E.netTemp([5, 10, -5, -15]), { net: -5, bonus: 10, penalty: -15 });
  assert.equal(E.netTemp([5, 5]).net, 5);
  assert.equal(E.netTemp([]).net, 0);
});

ok("wartości pochodne (s. 15–17, 150, 444)", () => {
  const D = E.DERIVED_123;
  assert.equal(D.sats(10), 10); assert.equal(D.sats(-5), -5); assert.equal(D.sats(4), 0);
  assert.equal(D.speed(10), 5); assert.equal(D.speed(5), 0); assert.equal(D.speed(-20), -10);
  assert.equal(D.sneak(20), 5); assert.equal(D.sneak(15), 0);
  assert.equal(D.fly(10), 10);
  assert.equal(D.maim(10), 2); assert.equal(D.cripple(10), 1); assert.equal(D.cripple(-9), 0);
  assert.equal(D.carry(15), 15);
  assert.equal(D.initiative(10), 0); assert.equal(D.initiative(-10), -10);
});

ok("opisy ×5", () => {
  assert.equal(E.scaleAttrText("(+1 PER, +2 Energy Weapons)"), "(+5 PER, +2 Energy Weapons)");
  assert.equal(E.scaleAttrText("+2STR, +1 CHA, -2 INT, +5 vs. Poison"), "+10 STR, +5 CHA, -10 INT, +5 vs. Poison");
  assert.equal(E.scaleAttrText("-4 CHA, - 4 INT"), "-20 CHA, -20 INT");
  assert.equal(E.scaleAttrText("+10 Max AP, +1 STR"), "+10 Max AP, +5 STR");
  assert.equal(E.scaleAttrText("Penalties increase by 1 after each use"), "Penalties increase by 5 after each use");
  assert.equal(E.scaleAttrText("up to 3×STR together"), "up to 3×STR together");
});

ok("Mint-als jak w 1.23 (+5 PER → +25 PER)", () => {
  const orange = E.patchChems123(data("chems.json")).find(c => /^Orange Mint-als/.test(c.name));
  assert.match(orange.benefits, /\+25 PER/);
  assert.match(orange.withdrawal, /-5 INT, -5 PER/);
});

ok("katalog: talizman leczący 60 ładunków, ubrania +5", () => {
  const cat = E.patchCatalog123(data("catalog.json"));
  const tal = cat.gear.find(e => e.heal === "talisman");
  assert.equal(tal.charges, 60);
  assert.match(tal.notes, /60 charges/);
  const vest = cat.armor.find(e => e.name === "Leather Vest");
  if (vest) assert.match(vest.notes, /\+5 CHA/);
  // dane źródłowe (1.22) bez zmian
  assert.equal(data("catalog.json").gear.find(e => e.heal === "talisman").charges, 50);
});

ok("osioł: dwie kości na CHA/INT tylko w 1.23", () => {
  assert.equal(E.donkeyDice({ race: "Donkey", attr: "cha" }, true), 2);
  assert.equal(E.donkeyDice({ race: "Donkey", attr: "int" }, true), 2);
  assert.equal(E.donkeyDice({ race: "Donkey", attr: "str" }, true), 1);
  assert.equal(E.donkeyDice({ race: "Unicorn", attr: "int" }, true), 1);
  assert.equal(E.donkeyDice({ race: "Donkey", attr: "int" }, false), 1);
});

ok("attrRollMod tylko w 1.23", () => {
  const actor = { system: { attributes: { end: { fxRoll: -10 } } } };
  assert.equal(E.attrRollMod(actor, "end"), -10);
  edition = "1.22"; assert.equal(E.attrRollMod(actor, "end"), 0); edition = "1.23";
});

ok("opisy zaklęć z 1.23 (rules-1.23.json)", () => {
  const over = data("rules-1.23.json");
  const lists = E.patchLists123({ spells: data("spells.json"), recipes: data("recipes.json"), maneuvers: data("maneuvers.json") }, over);
  assert.match(lists.spells.find(e => e.name === "Earburst").desc, /\(INT\/3\) ?x ?5/);
  assert.match(lists.recipes.find(e => e.name === "Imbue Attribute").desc, /\+10 roll bonus/);
  assert.match(lists.maneuvers.find(e => e.name === "Dust in the Eyes").desc, /2 step penalty/);
  for (const [key, entries] of Object.entries(over)) if (key !== "_source") for (const name of Object.keys(entries))
    assert.ok(lists[key].some(e => e.name === name), `${key}: ${name} jest w danych`);
});

ok("profile edycji: te same pola, rules() według ustawienia świata", () => {
  const keys = o => Object.keys(o).sort();
  assert.deepEqual(keys(E.LEGACY_122), keys(E.CORE_123));
  assert.deepEqual(keys(E.LEGACY_122.derived), keys(E.CORE_123.derived));
  assert.equal(E.rules().id, "1.23");
  edition = "1.22"; assert.equal(E.rules().id, "1.22"); assert.equal(E.is123(), false); edition = "1.23";
  edition = "9.99"; assert.equal(E.rules().id, "1.22"); edition = "1.23";   // nieznana edycja → Legacy
});

ok("1.22: punkty się sumują, sytuacyjne ×10 / ×5, pochodne bez premii", () => {
  const L = E.LEGACY_122;
  assert.deepEqual(L.attrTemp([{ v: 1 }, { v: 2 }, { v: -1 }]), { temp: 2, tempBonus: 0, bonus: 0, penalty: 0, stackNote: false });
  assert.equal(L.situationalTemp({ value: 2 }, { onAttr: true }), 20);
  assert.equal(L.situationalTemp({ value: 2 }, { onSkill: true }), 10);
  assert.equal(L.derived.sats(10), 0);
  assert.equal(L.sneakSpeed(25), 10);
  assert.equal(L.earthPony.skillPointPerLevel, 1);
  assert.equal(L.namedArmor.skillRoll, 5);
  assert.equal(L.rollDice({ race: "Donkey", attr: "cha" }), 1);
});

ok("1.23: wypadkowa premii, sytuacyjne ×5, skradanie z premii AGI", () => {
  const C = E.CORE_123;
  assert.deepEqual(C.attrTemp([{ v: 5 }, { v: 10 }, { v: -5 }]), { temp: 0, tempBonus: 5, bonus: 10, penalty: -5, stackNote: true });
  assert.equal(C.situationalTemp({ value: 2 }, { onAttr: true }), 10);
  assert.equal(C.situationalTemp({ value: 2 }, { onSkill: true }), 10);
  assert.equal(C.sneakSpeed(30, 5, 20), 15);   // (30 − 5) / 2 → 10, + 5 za 20 pkt AGI
  assert.equal(C.earthPony.skillPointPerLevel, 0);
  assert.equal(C.namedArmor.skillRoll, 3);
  assert.equal(C.rollDice({ race: "Donkey", attr: "int" }), 2);
});

console.log(`edycja 1.23: ${n} sprawdzeń OK`);
