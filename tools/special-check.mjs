#!/usr/bin/env node
/**
 * S.P.E.C.I.A.L. na karcie w obu edycjach: prawdziwe prepareDerivedData i rollContext na atrapie Foundry.
 *   node tools/special-check.mjs
 */
import assert from "node:assert/strict";

const deep = () => new Proxy(function () {}, {
  get: (o, p) => p === "prototype" ? o.prototype : p === Symbol.toPrimitive ? () => "" : p === Symbol.iterator ? function* () {} : p === "then" ? undefined : (o[p] ??= deep()),
  apply: () => deep(), construct: () => deep()
});
class Field { constructor(a) { this.a = a; } init() { return this.a?.initial; } }
const kind = d => class extends Field { init() { return this.a?.initial ?? (typeof d === "function" ? d() : d); } };
class SchemaField extends Field { init() { return Object.fromEntries(Object.entries(this.a).map(([k, f]) => [k, f.init?.()])); } }
const Str = kind("");
const g = globalThis;
g.foundry = deep();
g.foundry.data = { fields: { NumberField: kind(0), StringField: Str, HTMLField: Str, FilePathField: Str, ColorField: Str, BooleanField: kind(false),
  ArrayField: kind(() => []), SetField: kind(() => []), ObjectField: kind(() => ({})), SchemaField } };
g.foundry.abstract = { TypeDataModel: class {} };
let edition = "1.23";
g.game = { settings: { get: (ns, k) => (k === "rulesEdition" ? edition : undefined) }, time: { worldTime: 0 }, i18n: { lang: "en", localize: k => k }, user: {}, system: { id: "foe-rpg" } };
g.Hooks = { on() {}, once() {} };
for (const k of ["CONFIG", "CONST", "ui", "document"]) g[k] = deep();

const { CharacterData } = await import("../module/data.mjs");
const { rollContext, earthBoostOf } = await import("../module/effects.mjs");
const { attrRollMod, skillRollMod } = await import("../module/edition.mjs");

const feat = (name, ...effects) => ({ type: "feature", name, flags: {}, system: { active: true, effects } });
const temp = (target, value, when = "") => ({ type: "tempAttr", target, value, when });
function make({ race = "Unicorn", level = 5, rads = 0, items = [], flags = {} } = {}, ed = "1.23") {
  edition = ed;
  const system = Object.assign(Object.create(CharacterData.prototype), new SchemaField(CharacterData.defineSchema()).init());
  Object.assign(system, { race, level });
  system.resources.rads.value = rads;
  const actor = { type: "character", system, flags: { "foe-rpg": flags }, items: items.map((i, n) => ({ id: `i${n}`, ...i })) };
  system.parent = actor;
  system.prepareDerivedData();
  return actor;
}
/** Suma modyfikatorów rzutu, gdy gracz zaznaczy wszystkie pola sytuacyjne (jak w promptMfd). */
function ticked(actor, ctx) {
  const rc = rollContext(actor, ctx);
  return rc.fixedMod + rc.situational.reduce((s, x) => s + x.mod, 0) + rc.tempFix(rc.situational);
}
const CHA = { kind: "attr", attr: "cha" }, PER = { kind: "attr", attr: "per" };
let n = 0;
const ok = (name, fn) => { fn(); n++; console.log(`ok  ${name}`); };

const vest = feat("Vest", temp("cha", 1)), dressed = feat("Dressed for Success", temp("cha", 1, "Peaceful conversation"));
ok("okno rzutu 1.23: najsilniejsza premia i najsilniejsza kara", () => {
  const a = make({ items: [vest, dressed] });
  assert.equal(ticked(a, CHA), 10);
  assert.equal(ticked(a, { kind: "skill", skill: "speech", skillAttr: "cha" }), 10);
  assert.equal(ticked(make({ items: [feat("Grape", temp("cha", 5)), dressed] }), CHA), 25);
  assert.equal(ticked(make({ items: [vest, feat("Withdrawal", temp("cha", -1)), dressed] }), CHA), 5);
  assert.equal(rollContext(a, CHA).fixedMod, 5);
});
ok("Four-Eyes sumuje się z innymi premiami (s. 71)", () => {
  assert.equal(ticked(make({ items: [feat("Hat", temp("per", 1)), feat("Four-Eyes", temp("per", 2, "Wearing glasses"))] }), PER), 15);
  assert.equal(make({ items: [feat("Hat", temp("per", 1)), feat("Four-Eyes", temp("per", 2))] }).system.attributes.per.tempBonus, 15);
});
ok("1.22: premie się sumują jak dotąd", () => {
  const a = make({ items: [vest, dressed] }, "1.22");
  assert.equal(a.system.attributes.cha.tn, 60);
  assert.equal(ticked(a, CHA), 10);
});
ok("kucyk ziemski z 1.22: drugi atrybut z karty", () => {
  const roll = (a, k) => a.system.attributes[k].fxRoll;
  let a = make({ race: "Earth Pony" });
  assert.deepEqual([roll(a, "end"), roll(a, "str"), earthBoostOf(a)], [5, 0, ""]);
  a = make({ race: "Earth Pony", flags: { earthBoost: "str" } });
  assert.deepEqual([roll(a, "end"), roll(a, "str"), a.system.skills.melee.fxRoll], [5, 5, 5]);
  // postać z Kreatora 1.23: wybór z cechy rasy; późniejszy wybór na karcie go zastępuje, nie dubluje
  const race = feat("Race", { type: "levelRoll", target: "end,int", value: 1, when: "" });
  a = make({ race: "Earth Pony", items: [race] });
  assert.deepEqual([roll(a, "end"), roll(a, "int"), earthBoostOf(a)], [5, 5, "int"]);
  a = make({ race: "Earth Pony", items: [race], flags: { earthBoost: "str" } });
  assert.deepEqual([roll(a, "end"), roll(a, "int"), roll(a, "str")], [5, 0, 5]);
  a = make({ race: "Earth Pony", flags: { earthBoost: "str" } }, "1.22");
  assert.deepEqual([roll(a, "end"), roll(a, "str")], [0, 0]);
});
ok("automatyczne rzuty: premia kucyka ziemskiego i tymczasowe", () => {
  const a = make({ race: "Earth Pony", items: [feat("Buck", temp("end", 2))] });
  assert.equal(attrRollMod(a, "end"), 15);
  assert.equal(skillRollMod(a, "survival"), 15);
  edition = "1.22"; assert.equal(attrRollMod(a, "end"), 0);
});
ok("promieniowanie: alikorny i ghule dostają premie", () => {
  const end = (race, ed) => { const a = make({ race, rads: 400 }, ed).system.attributes; return ed === "1.22" ? a.end.temp : a.end.tempBonus; };
  assert.deepEqual(["Unicorn", "Halicorn", "Alicorn (Unity)", "Ghoul"].map(r => end(r, "1.23")), [-10, -10, 10, 10]);
  assert.deepEqual(["Unicorn", "Alicorn (Unity)", "Ghoul"].map(r => end(r, "1.22")), [-2, 2, 2]);
  assert.equal(make({ race: "Alicorn", rads: 100 }).system.attributes.end.tempBonus, 0);
});
console.log(`SPECIAL: ${n} sprawdzeń OK`);
