/** MIG-07. Starsze nazwy kart oraz zgodność lokacji, skutków ran i wydruku z modelem aktora. */
import assert from "node:assert/strict";
import { make, settings } from "./src/character-fixture.mjs";

const { HIT_TABLES, hitTableFor, tableLocations, hitLocation, effectiveDT, woundsFrom } = await import("../module/combat.mjs");
const { RACES } = await import("../module/creation-data.mjs");
const { newTokenDefaults, raceSight, raceSightChange } = await import("../module/tokens.mjs");
const { isBatPony } = await import("../module/shadow-data.mjs");
const { naturalFromText, WINGS } = await import("../module/natural-weapons-data.mjs");
const { printData } = await import("../module/print-sheet.mjs");
const { raceArtKey } = await import("../module/print-sheet-html.mjs");
foundry.utils.deepClone = structuredClone;

for (const key of Object.keys(HIT_TABLES)) {
  const valid = tableLocations(key);
  for (const melee of [true, false]) for (let die = 1; die <= 20; die++) {
    const { loc, total } = hitLocation(key, die, { melee });
    if (key === "biped" && total === 20) assert.equal(loc, null);
    else assert.ok(valid.includes(loc));
  }
}
const sight = raceSight("Bat Pony");
assert.ok(sight);
for (const race of ["Thestral", "Testral", "Bat Pony", "BatPony", "Kucyk nietoperzowy", "bat"]) {
  assert.ok(RACES.bat.match.test(race));
  assert.equal(isBatPony({ system: { race } }), true);
  assert.equal(hitTableFor(race), "pegasus");
  assert.ok(naturalFromText(race).includes(WINGS));
  assert.equal(raceArtKey(race), "bat");
  assert.deepEqual(raceSight(race), sight);
  const data = { system: { race } };
  const custom = { sight: { enabled: false, range: 15 } };
  for (const type of ["character", "npc"]) {
    assert.deepEqual(newTokenDefaults(type, data).sight, { enabled: true, ...sight });
    assert.equal(newTokenDefaults(type, data, custom).sight, undefined);
    assert.equal(newTokenDefaults(type, { ...data, prototypeToken: custom }).sight, undefined);
  }
  assert.equal(raceSightChange("Bat Pony", race, { range: 15 }), null);
  assert.equal(raceSightChange("Unicorn", race, custom.sight), null);
  assert.equal(raceSightChange("Unicorn", race, { range: 15 }), null);
  assert.deepEqual(raceSightChange("Unicorn", race, { range: 0 }), { ...sight, enabled: true });
  assert.equal(raceSightChange(race, "Unicorn", { ...sight, range: 25 }), null);
  assert.equal(raceSightChange(race, "Unicorn", sight).range, 0);
}
assert.equal(hitTableFor("Combat Pony"), "earth");
assert.equal(raceSight("Combat Pony"), null);
assert.equal(hitTableFor("Unicorn"), "unicorn");
assert.equal(hitTableFor("Changeling"), "alicorn");

const armor = (dt, wear, equipped = true) => ({
  type: "armor", name: "Test", flags: {}, system: { category: "light", dt, equipped, cover: { wings: true }, wear: { wings: wear } }
});
for (const ed of ["1.22", "1.23"]) for (const waLooks of [false, true]) for (const waRules of [false, true]) {
  Object.assign(settings, { waLooks, waRules });
  for (const lang of ["en", "pl"]) {
    game.i18n.lang = lang;
    for (const race of Object.values(RACES)) {
      if (race.racial?.flight) assert.ok(tableLocations(hitTableFor(race.label)).includes("wings"), race.label);
    }
    const a = make({ race: RACES.bat.label, items: [armor(11, 5), armor(8, 0), armor(25, 0, false)] }, ed);
    const s = a.system;
    s.skills.flight.known = true;
    s.prepareDerivedData();
    assert.equal(s.canFly, true);
    assert.equal(s.locations.wings.dtTotal, 8);
    assert.equal(s.locations.head.armorDt, 0);
    const dt = effectiveDT(s.locations.wings.dtTotal, 3);
    assert.equal(dt, 5);
    assert.equal(effectiveDT(dt, dt + 1), 0);
    assert.equal(woundsFrom(2 * s.dmgPerWound - 1, s.dmgPerWound), 1);
    const printed = printData(a).locs.find(l => l.key === "wings");
    assert.equal(printed.off, false);
    assert.equal(printed.dt, s.locations.wings.dtTotal);
    const base = [s.initMod, s.resources.sats.max, s.speed, s.totalWounds];
    s.locations.wings.wounds = s.locations.wings.crippleAt;
    s.prepareDerivedData();
    assert.equal(s.canFly, false);
    assert.equal(s.dead, false);
    assert.ok(printData(a).wounds.some(w => w.bad));
    s.locations.wings.wounds = 0;
    s.prepareDerivedData();
    assert.equal(s.canFly, true);
    assert.deepEqual([s.initMod, s.resources.sats.max, s.speed, s.totalWounds], base);
  }
}
console.log("Walka: 7 tabel trafień, nazwy ras, DT, rany, lot, token i wydruk w 8 konfiguracjach × PL/EN OK");
