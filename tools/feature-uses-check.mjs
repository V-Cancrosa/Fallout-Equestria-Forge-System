/** Zmiana nazwy na karcie nie dodaje ani nie usuwa zdolności z zapisanego wpisu. */
import assert from "node:assert/strict";
import { make, settings } from "./src/character-fixture.mjs";

const { TRAITS, HINDRANCES } = await import("../module/creation-data.mjs");
const { resolveFeature, featureItem } = await import("../module/creator-logic.mjs");
const { perkItemData } = await import("../module/perks.mjs");
const { hasShadowflash, loveState } = await import("../module/shadow-data.mjs");
const { spellLimits } = await import("../module/magic.mjs");
const { isIlliterate, readPoints } = await import("../module/books-data.mjs");
const { hasComputerWhiz, terminalAccess } = await import("../module/terminal-data.mjs");
const { isCyborg, cyberFilter } = await import("../module/cyber-data.mjs");
const { regenMinutes } = await import("../module/strain.mjs");
const { throwInfo } = await import("../module/throw.mjs");
const trait = (key, ch = {}, gm = false) => featureItem(resolveFeature("trait", key, TRAITS[key], ch), { gm });
const flaw = key => featureItem(resolveFeature("hindrance", key, HINDRANCES[key]));
const perk = name => perkItemData({ name, desc: "Test", level: 1 });
const terminal = { powered: true, security: "test", state: { lockouts: 1 } };
const implant = (name, id) => ({
  id, type: "feature", name, system: { active: true, kind: "implant", effects: [] },
  flags: { "foe-rpg": { cyber: name } }
});

function observe(a) {
  a.system.prepareDerivedData();
  return {
    spells: spellLimits(a), read: readPoints(a), shadow: hasShadowflash(a), love: loveState(a),
    cyber: isCyborg(a), terminal: terminalAccess(a, terminal), whiz: hasComputerWhiz(a),
    throw: throwInfo(a, { type: "gear", system: { weight: 20 } })
  };
}

for (const ed of ["1.22", "1.23"]) for (const waRules of [false, true]) for (const waLooks of [false, true]) {
  Object.assign(settings, { waRules, waLooks });
  for (const lang of ["en", "pl"]) {
    game.i18n.lang = lang;
    const a = make({ items: [trait("magicalSavant"), trait("shadowflash"), trait("changelingQueen", {}, true),
      trait("cyberpony", { level: "3" }), perk("Computer Whiz"), perk("Bookworm"), perk("Heave Ho!")] }, ed);
    const before = observe(a);
    assert.ok(before.shadow && before.love.queen && before.cyber && before.terminal.hack);
    assert.equal(before.read.total, 2);
    assert.equal(before.spells[4], 2);
    for (const i of a.items) i.name = "Illiterate";
    assert.deepEqual(observe(a), before);
    assert.equal(isIlliterate(a), false);
    const ill = flaw("illiterate");
    ill.name = "Test";
    a.items.push(ill);
    assert.equal(isIlliterate(a), true);
    assert.equal(terminalAccess(a, terminal).hack, false);
    ill.system.active = false;
    assert.equal(terminalAccess(a, terminal).hack, true);
    const b = make({ items: [implant("Nemean", "x"), implant("Basilisk", "y")] }, ed);
    b.items.forEach(i => { i.name = "Test"; });
    assert.equal(cyberFilter(b)(b.items[0], { type: "dt" }), false);
    b.items[1].system.active = false;
    assert.equal(cyberFilter(b)(b.items[0], { type: "dt" }), true);

    for (const [variant, minutes] of Object.entries({ regen30: 30, regen45: 45, both: 45, cap4: 60, cap8: 60 })) {
      for (const gm of [true, false]) {
        const c = trait("channeler", { variant }, gm);
        const creation = JSON.stringify({ choices: { "t:channeler": { variant: gm ? "cap4" : variant } } });
        const caster = make({ items: [c], flags: { creation } }, ed);
        assert.equal(regenMinutes(caster), minutes);
        caster.items[0].name = "Channeler 30 min";
        caster.items[0].system.description = "";
        assert.equal(regenMinutes(caster), minutes);
        caster.items[0].system.active = false;
        assert.equal(regenMinutes(caster), 60);
      }
    }
    const legacy = { name: "Channeler (45 min)", type: "feature", system: {} };
    assert.equal(regenMinutes(make({ items: [legacy], flags: { creation: "{" } }, ed)), 45);
  }
}
console.log("Użycie cech: narzędzia, magia, implanty i regeneracja, 8 konfiguracji PL/EN OK");
