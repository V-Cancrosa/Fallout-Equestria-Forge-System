#!/usr/bin/env node
/**
 * S.P.E.C.I.A.L. na karcie w obu edycjach: prawdziwe prepareDerivedData i rollContext na atrapie Foundry.
 *   node tools/special-check.mjs
 */
import assert from "node:assert/strict";

import { make, settings } from "./src/character-fixture.mjs";
const { rollContext, earthBoostOf, actorEffects, describeFx, shortFx } = await import("../module/effects.mjs");
const { attrRollMod, skillRollMod } = await import("../module/edition.mjs");

const feat = (name, ...effects) => ({ type: "feature", name, flags: {}, system: { active: true, effects } });
const temp = (target, value, when = "") => ({ type: "tempAttr", target, value, when });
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
  settings.rulesEdition = "1.22"; assert.equal(attrRollMod(a, "end"), 0);
});
ok("promieniowanie: alikorny i ghule dostają premie", () => {
  const end = (race, ed) => { const a = make({ race, rads: 400 }, ed).system.attributes; return ed === "1.22" ? a.end.temp : a.end.tempBonus; };
  assert.deepEqual(["Unicorn", "Halicorn", "Alicorn (Unity)", "Ghoul"].map(r => end(r, "1.23")), [-10, -10, 10, 10]);
  assert.deepEqual(["Unicorn", "Alicorn (Unity)", "Ghoul"].map(r => end(r, "1.22")), [-2, 2, 2]);
  assert.equal(make({ race: "Alicorn", rads: 100 }).system.attributes.end.tempBonus, 0);
});
const { autoSummary, perkItemData } = await import("../module/perks.mjs");
const { HINDRANCES } = await import("../module/creation-data.mjs");
const { resolveFeature, featureItem } = await import("../module/creator-logic.mjs");
foundry.utils.escapeHTML = String;
ok("nazwa na karcie nie zmienia mnożnika, kumulacji ani źródła w oknie rzutu", () => {
  for (const ed of ["1.22", "1.23"]) for (const waRules of [false, true]) for (const waLooks of [false, true]) {
    Object.assign(settings, { rulesEdition: ed, waRules, waLooks });
    for (const lang of ["en", "pl"]) {
      game.i18n.lang = lang;
      const perk = perkItemData({ name: "Dressed for Success", level: 1, desc: "Test" });
      const glasses = featureItem(resolveFeature("hindrance", "fourEyes", HINDRANCES.fourEyes));
      const hat = feat("Hat", temp("per", 1));
      const original = make({ items: [perk, glasses, hat] }, ed);
      const renamed = [perk, glasses, hat].map((e, i) => ({ ...e, name: "Test " + i }));
      const saved = structuredClone(renamed);
      const a = make({ items: renamed }, ed);
      for (const ctx of [CHA, PER, { kind: "skill", skill: "speech", skillAttr: "cha" }]) {
        assert.equal(ticked(a, ctx), ticked(original, ctx));
      }
      const effect = actorEffects(a).find(e => e.id === "i0.0");
      assert.equal(effect.source, "Test 0");
      const bonus = ed === "1.23" ? /\+10\b/ : /\+1\b/;
      assert.match(autoSummary(perk.name), bonus);
      assert.match(perk.system.description, bonus);
      assert.match(describeFx(effect), bonus);
      assert.match(shortFx(effect), bonus);
      assert.equal(ticked(a, PER), ed === "1.23" ? 15 : 20);
      assert.equal(ticked(a, CHA), 10);
      assert.deepEqual(renamed, saved);
      if (ed === "1.23") {
        const fixed = feat("Test", temp("per", 2));
        fixed.flags = glasses.flags;
        const rad = feat("New name", temp("per", 1));
        rad.flags = { "foe-rpg": { perk: { name: "Rad Sight" } } };
        const actor = make({ items: [fixed, rad, hat] }, ed);
        assert.equal(actor.system.attributes.per.tempBonus, 20);
        assert.equal(attrRollMod(actor, "per"), 20);
        assert.equal(actor.system.attributes.per.tn, 50);
        assert.equal(actor.system.attributes.per.tempSources[1], "New name +10");
      }
    }
  }
});
console.log(`SPECIAL: ${n} sprawdzeń OK`);
