/** MIG-04 i MIG-05. Regresje implementacji, bez oceny kompletności reguł. */
import assert from "node:assert/strict";
import { radLevel, bodyEffects, isGhoul } from "../../module/body.mjs";
import { absorbedRate, ambientRads, radLog, radsOnDay } from "../../module/survival-data.mjs";
import { accumulate, cleanse, dosePlan, freshTaint, step } from "../../module/taint-data.mjs";
import { effectiveDensity, pinkWounds } from "../../module/pink-data.mjs";
import { pinkAt, pinkRow, pinkTick } from "../../module/pink.mjs";
import { actorEffects } from "../../module/effects.mjs";
import { stateOf } from "../../module/skin-apply.mjs";

const F = "foe-rpg";
function radiation() {
  for (const min of [200, 400, 600, 800, 1000]) {
    assert.equal(radLevel(min).min, min);
    assert.notEqual(radLevel(min - 1)?.min, min);
  }
  assert.equal(absorbedRate(8, 25), 8);
  assert.equal(absorbedRate(8, 26), 0);
  assert.equal(absorbedRate(20, 26), 20);
  const a = ambientRads(8, 5, 25);
  const b = ambientRads(8, 5, 25, a.carry);
  assert.equal(a.rads + b.rads, ambientRads(8, 10, 25).rads);
  const first = radLog(null, 0, 400, 1);
  assert.equal(first.severe, null);
  const second = radLog(first, 400, 401, 2);
  assert.equal(second.severe.at, 2);
  assert.equal(radLog(second, 401, 400, 3).severe, null);
  assert.equal(radsOnDay(radLog(second, 401, 410, 86401), 0), 401);
  assert.equal(first.today, 400);
  assert.equal(radLog(null, 999, 1000, 0).lethal, 0);
  assert.equal(isGhoul({ items: [{ type: "feature", name: "Ghoulfriend" }] }), false);
  assert.equal(isGhoul({ items: [{ type: "feature", name: "Ghul z Canterlotu", system: {} }] }), true);
}

function taint() {
  const st = freshTaint();
  const part = accumulate(st, 0.75);
  const whole = accumulate(part.st, 0.25);
  assert.equal(whole.n, 1);
  assert.equal(whole.st.acc, 0);
  const plan = dosePlan(st, 3);
  assert.deepEqual(plan.list.map(x => x.skip), [true, true, false]);
  assert.equal(dosePlan({ pos: 8 }, 4).list.length, 0);
  const next = step(st, 2, "success").st;
  assert.equal(next.wins, 1);
  const cleaned = cleanse({ ...next, acc: 0.5 });
  assert.deepEqual([cleaned.pos, cleaned.acc, cleaned.wins, cleaned.cleansed], [0, 0, 1, 1]);
  assert.deepEqual(st, freshTaint());
}

const zone = (density, since = 0, persistent = false) => ({ flags: { [F]: { pink: { density, since, persistent } } } });
function zones(hooks) {
  const scene = zone(4);
  const region = zone(5, 0, true);
  scene.regions = [region];
  assert.equal(pinkAt({ parent: scene, regions: new Set() }, 3600), 3);
  assert.equal(pinkAt({ parent: scene, regions: new Set([region]) }, 3600), 5);
  assert.equal(effectiveDensity({ density: 4, since: 0 }, 3599), 4);
  const options = { rng: () => 1, exposed: ["flLeg"] };
  assert.deepEqual(pinkWounds(3, 1, { ...options, bookOnly: true }), {});
  assert.deepEqual(pinkWounds(5, 1, { ...options, bookOnly: true }), pinkWounds(4, 1, options));
  assert.deepEqual(pinkWounds(4, 1, { ...options, breathe: true }), { flLeg: 1 });
  for (const name of ["preUpdateRegion", "preUpdateScene"]) {
    const change = patch => {
      const changes = { flags: { [F]: { pink: patch } } };
      for (const hook of hooks[name]) hook(scene, changes, {}, "test");
      return changes.flags[F].pink;
    };
    assert.deepEqual(change({ density: "4" }), { density: "4" });
    assert.equal(change({ density: 2 }).since, 7200);
    assert.equal(change({ density: 2, since: 500 }).since, 500);
    scene.flags[F].pink.persistent = true;
    assert.equal(change({ persistent: false }).since, 7200);
    scene.flags[F].pink.persistent = false;
  }
}

async function checkScream(settings, values) {
  const pip = { type: "gear", name: "PipBuck", system: { category: "pipbuck", equipped: true } };
  let prepared = 0, rendered = 0;
  const actor = {
    type: "character", system: {}, items: [pip], flags: { [F]: {} },
    setFlag(ns, key, value) { this.flags[ns][key] = value; },
    createEmbeddedDocuments(type, [data]) { this.items.push({ id: "scream", ...data }); },
    deleteEmbeddedDocuments(type, [id]) { this.items = this.items.filter(i => i.id !== id); },
    prepareData() { prepared++; }
  };
  const scene = zone(2, 0, true);
  scene.tokens = [{ actor, parent: scene }];
  const old = { actors: game.actors, scenes: game.scenes, apps: foundry.applications.instances };
  try {
    game.actors = [actor];
    game.scenes = { active: scene };
    foundry.applications.instances = new Map([[1, { document: { documentName: "Actor" }, render() { rendered++; } }]]);
    values.set("waRules", true).set("pinkCloud", true).set("pinkScream", true);
    await pinkTick(actor, 6, 6);
    await pinkTick(actor, 12, 6);
    assert.equal(actor.items.length, 2);
    assert.equal(actor.items[1].flags[F].pink, "scream");
    for (const key of ["pinkCloud", "pinkScream"]) {
      values.set(key, false);
      settings.get(key).onChange(false);
      assert.equal(actor.items.length, 2);
      assert.equal(stateOf(actor).jolted, false);
      values.set(key, true);
    }
    assert.deepEqual([prepared, rendered], [2, 2]);
    pip.system.equipped = false;
    await pinkTick(actor, 18, 6);
    assert.deepEqual(actor.items, [pip]);
    pip.system.equipped = true;
    await pinkTick(actor, 24, 6);
    assert.equal(actor.items.length, 2);
    scene.flags[F].pink.density = 1;
    await pinkTick(actor, 30, 6);
    assert.deepEqual(actor.items, [pip]);
  } finally {
    game.actors = old.actors;
    game.scenes = old.scenes;
    foundry.applications.instances = old.apps;
  }
}

export async function checkHazards({ hooks, values, settings }) {
  const oldTime = game.time;
  game.time = { worldTime: 7200 };
  try {
    radiation();
    taint();
    zones(hooks);
    const actor = {
      type: "character", system: { resources: { rads: { value: 400 } }, race: "Unicorn" },
      flags: { [F]: { pinkState: { in: true } } },
      items: [{ id: "test", type: "feature", name: "test", flags: { [F]: { pink: "scream" } },
        system: { active: true, effects: [{ type: "tempAttr", target: "per", value: -1 }] } }]
    };
    const saved = structuredClone(actor);
    const hasScream = () => actorEffects(actor).some(e => e.id === "test.0");
    for (const ed of ["1.22", "1.23"]) for (const looks of [true, false]) for (const house of [true, false]) {
      values.set("rulesEdition", ed).set("waRules", house).set("waLooks", looks).set("pinkCloud", true).set("pinkScream", true);
      assert.equal(hasScream(), house);
      assert.equal(stateOf(actor).jolted, house);
      assert.ok(pinkRow(actor));
      values.set("pinkScream", false);
      assert.equal(hasScream(), false);
      values.set("pinkCloud", false).set("pinkScream", true);
      assert.equal(hasScream(), false);
      assert.equal(stateOf(actor).jolted, false);
      assert.equal(stateOf(actor).pink, false);
      assert.equal(pinkRow(actor), null);
      assert.equal(bodyEffects(actor).find(e => e.id === "rad.end")?.value, -2);
    }
    assert.deepEqual(actor, saved);
    await checkScream(settings, values);
    console.log("Zagrożenia: Rads, Taint, strefy, efekty i karta w 8 konfiguracjach OK");
  } finally { game.time = oldTime; values.clear(); }
}
