/** MIG-01/02. Wynik zmiany profilu ma być taki jak po otwarciu osobnej kopii tej samej karty. */
import assert from "node:assert/strict";
import { make, settings } from "./src/character-fixture.mjs";

Object.assign(settings, { overloadRule: "tiers", pinkCloud: true, pinkScream: true });
const configs = [];
for (const rulesEdition of ["1.22", "1.23"]) for (const waRules of [false, true]) for (const waLooks of [false, true]) {
  configs.push({ rulesEdition, waRules, waLooks });
}
const feature = (value, n) => ({
  id: "feature" + n, type: "feature", name: "Test " + n, flags: {},
  system: { active: true, effects: [{ type: "tempAttr", target: "agi,end,str", value, when: "" }] }
});
const cards = [
  ["character", "Earth Pony"], ["character", "Ghoul"], ["npc", "Unicorn"],
  ["creature", "Test"], ["vehicle", "Vehicle"]
];

function open(type, race, config) {
  Object.assign(settings, config);
  const a = make({
    type, race, level: 8, rads: 400,
    items: [...[1, 2, -1].map(feature), {
      id: "pink", type: "feature", name: "Test", flags: { "foe-rpg": { pink: "scream" } },
      system: { active: true, effects: [{ type: "tempAttr", target: "per", value: -1, when: "" }] }
    }, {
      id: "gear", type: "gear", name: "Test", flags: {}, system: { qty: 3, weight: 65 }
    }],
    flags: { earthBoost: "agi", test: { preserve: true } }
  }, config.rulesEdition);
  a.system.locations.torso.wounds = 2;
  a.system.skills.sneak.points = 3;
  a.system.resources.sats.value = 30;
  a.system.prepareDerivedData();
  return a;
}
function snapshot(a) {
  const { parent, ...system } = a.system;
  assert.equal(parent, a);
  return structuredClone({ type: a.type, system, flags: a.flags, items: a.items });
}

let n = 0;
for (const lang of ["en", "pl"]) {
  game.i18n.lang = lang;
  for (const [type, race] of cards) {
    const expected = configs.map(c => snapshot(open(type, race, c)));
    assert.notEqual(expected[0].system.attributes.agi.tn, expected[4].system.attributes.agi.tn);
    assert.ok(expected[4].system.attributes.agi.tempNote);
    for (const [i, start] of configs.entries()) {
      const a = open(type, race, start);
      for (const [j, end] of configs.entries()) {
        Object.assign(settings, end);
        a.system.prepareDerivedData();
        assert.deepEqual(snapshot(a), expected[j], [lang, type, race, i, j].join(" "));
        Object.assign(settings, start);
        a.system.prepareDerivedData();
        assert.deepEqual(snapshot(a), expected[i], [lang, type, race, j, i].join(" "));
        n++;
      }
    }
  }
}
console.log("Powrót do profilu: " + n + " prób, postacie, NPC, stworzenia i pojazdy PL/EN OK");
