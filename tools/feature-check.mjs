/** MIG-02/03/04/07. Tożsamość cech po edycji widocznej nazwy na zapisanej karcie. */
import assert from "node:assert/strict";
import { make, settings } from "./src/character-fixture.mjs";

const { TRAITS, HINDRANCES } = await import("../module/creation-data.mjs");
const { resolveFeature, featureItem } = await import("../module/creator-logic.mjs");
const { perkItemData, perkRank, checkRequirements, reqView, skillPointsPerLevel } = await import("../module/perks.mjs");
const { maneuverLimits } = await import("../module/flight.mjs");
const { hasPowerArmorTraining } = await import("../module/saddle.mjs");
const { isGhoul } = await import("../module/body.mjs");
const { grantStatus } = await import("../module/grant-feature.mjs");
const feature = (key, gm = false) => featureItem(resolveFeature(TRAITS[key] ? "trait" : "hindrance", key, TRAITS[key] ?? HINDRANCES[key]), { gm });
const perk = name => perkItemData({ name, desc: "Test", level: 1 });
const manual = name => ({ name, type: "feature", system: { active: true, effects: [] } });
const suit = { type: "armor", name: "Test", system: { powered: true, equipped: true, effects: [
  { type: "sats", value: 6 }, { type: "tempAttr", target: "agi", value: -1 }
] } };

function observe(actor) {
  const s = actor.system;
  s.prepareDerivedData();
  const view = reqView(actor);
  return {
    training: hasPowerArmorTraining(actor), ghoul: isGhoul(actor), flight: s.canFly,
    maneuvers: maneuverLimits(actor), rank: s.skills.sneak.rank, points: skillPointsPerLevel(actor).total,
    rad: [s.attributes.end.temp, s.attributes.end.tempBonus], sats: s.resources.sats.max,
    armor: s.fx.sats, trained: checkRequirements("Power Armor Training trait", view).status
  };
}
// Katalog pozostaje źródłem nazw również po wczytaniu zapisów sprzed aktualizacji.
const { featureName } = await import("../module/feature-identity.mjs");
const keys = await import("../module/character-keys.mjs");
const data = await import("../module/data.mjs");
for (const k of ["ATTRS", "SKILLS", "LOCATIONS"]) assert.equal(keys[k], data[k]);
let checks = 0;
for (const ed of ["1.22", "1.23"]) for (const waRules of [false, true]) for (const waLooks of [false, true]) {
  Object.assign(settings, { waRules, waLooks });
  for (const lang of ["en", "pl"]) {
    game.i18n.lang = lang;
    for (const [kind, defs] of [["trait", TRAITS], ["hindrance", HINDRANCES]]) {
      for (const [key, def] of Object.entries(defs)) {
        const renamed = { ...manual("Test"), flags: { "foe-rpg": { source: kind + ":" + key } } };
        assert.equal(featureName(renamed), def.label);
      }
    }
    for (const type of ["character", "npc"]) {
      const items = [feature("ghoul"), feature("powerArmor", true), feature("flightless"),
        feature("touchedBySun", true), feature("aceFlyer"), suit];
      const a = make({ race: "Pegasus", items: structuredClone(items), rads: 400 }, ed);
      a.type = type;
      a.system.skills.flight.known = true;
      a.system.skills.sneak.bonus = -20;
      const before = observe(a);
      assert.equal(before.ghoul, true);
      assert.equal(before.training, true);
      assert.equal(before.armor, 6);
      assert.equal(before.flight, false);
      assert.equal(before.maneuvers.ace, true);
      assert.equal(before.rank, 0);
      assert.equal(before.trained, "ok");
      for (const i of a.items) if (i.type === "feature") i.name = "Test " + i.id;
      const saved = structuredClone(a.items);
      assert.deepEqual(observe(a), before, ed + " " + lang + " " + type);
      assert.deepEqual(a.items, saved);
      for (const i of a.items) if (i.type === "feature") i.system.active = false;
      const off = observe(a);
      assert.equal(off.ghoul, false);
      assert.equal(off.flight, true);
      assert.equal(off.armor, 0);
      assert.equal(off.maneuvers.ace, false);
      assert.equal(off.rank, 5);
      checks++;
    }

    const a = make({ race: "Dragon", items: [perk("Egghead")] }, ed);
    const points = skillPointsPerLevel(a).total;
    a.items[0].name = "Bookworm";
    a.system.prepareDerivedData();
    assert.equal(skillPointsPerLevel(a).total, points);
    assert.equal(perkRank(a, "Egghead"), 1);
    assert.equal(perkRank(a, "Bookworm"), 0);
    assert.equal(checkRequirements("Egghead perk", reqView(a)).status, "ok");
    assert.equal(checkRequirements("Bookworm perk", reqView(a)).status, "fail");
    a.items[0].name = "Power Armor Training";
    assert.equal(hasPowerArmorTraining(a), false);
    assert.equal(grantStatus(a, { kind: "trait", key: "powerArmor" }).has, false);
    const old = make({ items: [manual("Power Armour Training"), manual("Egghead (2)"), manual("Ghoul")] }, ed);
    assert.ok(hasPowerArmorTraining(old) && isGhoul(old));
    assert.equal(perkRank(old, "Egghead"), 1);
    const bad = manual("Ghoul");
    bad.flags = { "foe-rpg": { source: "trait:constructor", perk: { name: {} } } };
    assert.ok(isGhoul(make({ items: [bad] }, ed)));
  }
}
console.log("Cechy: " + checks + " kart postaci i NPC, nazwy własne, awans, lot, pancerz i promieniowanie OK");
