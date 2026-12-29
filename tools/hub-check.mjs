/** node tools/hub-check.mjs [ścieżka do lokalnej kopii FoE-Hub] */
import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { make, settings } from "./src/character-fixture.mjs";

const { api } = await import("../module/api.mjs");
const v = api.v1;
assert.ok(Object.isFrozen(v) && Object.isFrozen(v.ATTRS));
assert.deepEqual(Object.keys(v.ATTRS), ["str", "per", "end", "cha", "int", "agi", "luck"]);
// Starszy Hub importuje te symbole statycznie. Nie usuwaj jeszcze starych ścieżek.
for (const [file, names] of Object.entries({
  data: ["ATTRS"], skins: ["skinOf", "skinPaint"], taint: ["taintState"], combat: ["hitTableFor", "tableLocations"]
})) {
  const legacy = await import(`../module/${file}.mjs`);
  for (const name of names) assert.deepEqual(v[name], legacy[name], name);
}

// Odwzoruj układ Foundry na dysku bez instalacji w świecie ani wysyłania danych.
async function loadSnapshot(dir) {
  const root = mkdtempSync(join(tmpdir(), "foe-hub-"));
  try {
    mkdirSync(join(root, "systems"));
    symlinkSync(resolve(import.meta.dirname, ".."), join(root, "systems/foe-rpg"), "junction");
    const scripts = join(root, "modules/foe-hub/scripts");
    cpSync(join(resolve(dir), "scripts"), scripts, { recursive: true });
    game.foe = { api };
    document.createElement = () => ({ textContent: "" });
    globalThis.fetch = () => { throw new Error("Test offline"); };
    const hub = await import(pathToFileURL(join(scripts, "foe-hub.mjs")).href);
    assert.equal(typeof hub.snapshot, "function");
    return hub.snapshot;
  } finally { rmSync(root, { recursive: true, force: true }); }
}
const snapshot = process.argv[2] ? await loadSnapshot(process.argv[2]) : null;
for (const ed of ["1.22", "1.23"]) for (const waRules of [false, true]) for (const waLooks of [false, true]) {
  Object.assign(settings, { waLooks, waRules });
  const actor = make({
    flags: { skin: { forced: "paper" }, taint: { pos: 2, alicorn: 0 }, privateTest: true },
    items: [{ type: "feature", name: "Test", flags: {}, system: { active: true, kind: "trait",
      effects: [{ type: "tempAttr", target: "end", value: 1 }] } }]
  }, ed);
  Object.assign(actor, { id: "TestActor0000001", name: "Test" });
  const { system: s } = actor;
  const before = structuredClone({ flags: actor.flags, items: actor.items });
  const skin = v.skinOf(actor);
  assert.equal(skin, waLooks ? "paper" : "rulebook");
  assert.equal(v.skinPaint(skin).base, skin);
  assert.equal(v.taintState(actor).pos, 2);
  assert.ok(v.tableLocations(v.hitTableFor(s.race)).includes("horn"));
  assert.equal(s.attributes.end.tn, ed === "1.22" ? 60 : 50);
  if (snapshot) {
    const read = () => {
      const { updated, ...body } = snapshot(actor);
      assert.ok(Number.isFinite(Date.parse(updated)));
      return body;
    };
    const body = read();
    assert.deepEqual(read(), body);
    assert.equal(body.id, actor.id);
    assert.equal(body.skinId, skin);
    assert.deepEqual(body.taint, { pos: 2, alicorn: 0 });
    assert.ok(!("flags" in body) && !("items" in body));
    assert.deepEqual(body.attributes.end, { value: s.attributes.end.total, tn: s.attributes.end.tn });
    assert.equal(body.derived.speed, s.speed);
    assert.equal(body.skills.survival.tn, s.skills.survival.tn);
    assert.equal(body.locations.horn.dt, s.locations.horn.dtTotal);
    s.locations.horn.wounds++;
    assert.equal(read().locations.horn.wounds, body.locations.horn.wounds + 1);
    s.locations.horn.wounds--;
    assert.deepEqual(read(), body);
    for (const race of ["Thestral", "Bat Pony"]) {
      const bat = make({ race }, ed);
      Object.assign(bat, { id: "TestActor0000002", name: "Test" });
      const loc = snapshot(bat).locations;
      assert.equal(loc.wings.wounds, 0);
      assert.equal(loc.horn, undefined);
      bat.system.locations.wings.wounds++;
      assert.equal(snapshot(bat).locations.wings.wounds, 1);
    }
  }
  assert.deepEqual({ flags: actor.flags, items: actor.items }, before);
}
console.log(`API v1: 8 konfiguracji OK | snapshot FoE-Hub: ${snapshot ? "OK" : "pominięty (podaj ścieżkę do modułu)"}`);
