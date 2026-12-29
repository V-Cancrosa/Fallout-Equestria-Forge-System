/** MIG-11. Syntetyczne kolekcje, flagi, tokeny i zapis częściowy w obu profilach. */
import assert from "node:assert/strict";
import { HOOVES, HORN, WINGS } from "../module/natural-weapons-data.mjs";
import { applyNaturalWeapons } from "../module/natural-weapons-sync.mjs";
import { migrateLegacyItems } from "../module/migrations/legacy-items.mjs";

const cat = {
  weapons: [{ name: "Test Shock Pistol", icon: "test/pistol.svg" }, { name: "Blank" }, ...[HOOVES, HORN, WINGS].map(name => ({ name, icon: "test/natural.svg" }))],
  armor: [{ name: "Test armor", effects: [{ type: "fireDt", value: 1 }] }],
  bestiary: [{ name: "Test creature", icon: "test/creature.svg" }]
};
const flags = ["specialsMigrated", "shockMigrated", "listIconsMigrated", "armorFireMigrated", "naturalWeaponsMigrated"];
const collection = (...docs) => ({ contents: docs, [Symbol.iterator]: () => docs.values() });
function item(id, type, catalog, system, img = "") {
  return {
    id, type, system, img, flags: { "foe-rpg": { catalog }, other: { keep: true } },
    getFlag(ns, key) { return this.flags[ns][key]; }
  };
}
function world(ed, looks, house) {
  const values = { rulesEdition: ed, waLooks: looks, waRules: house };
  const writes = [], completed = [];
  const update = (docs, changes) => {
    for (const { _id, ...patch } of changes) {
      const doc = docs.contents.find(d => d.id === _id);
      assert.ok(doc);
      for (const [key, value] of Object.entries(patch)) {
        const route = key.split("."), last = route.pop();
        const dest = route.reduce((o, k) => o[k] ??= {}, doc);
        assert.notDeepEqual(dest[last], value, `zbędny zapis ${_id}.${key}`);
        dest[last] = structuredClone(value);
        writes.push([_id, key]);
      }
    }
    return changes.map(c => docs.contents.find(d => d.id === c._id));
  };
  function actor(id, ...items) {
    return {
      id, items: collection(...items), img: "icons/svg/mystery-man.svg", prototypeToken: { texture: { src: "custom/token.webp" } },
      flags: { "foe-rpg": { bestiary: "Test creature" } },
      async updateEmbeddedDocuments(kind, changes) { assert.equal(kind, "Item"); return update(this.items, changes); }
    };
  }
  const pc = actor("pc",
    item("shock", "weapon", "Test Shock Pistol", { specials: {} }),
    item("empty", "weapon", "Blank", { specials: {} }),
    item("armor", "armor", "Test armor", { effects: [{ type: "custom" }] }),
    item("manual", "weapon", "Custom", { damage: "5d8 5d6" }));
  Object.assign(pc, { type: "character", system: { race: "Unicorn" }, isOwner: true });
  const manual = item("hooves", "weapon", HOOVES, {}, "custom/test.svg");
  const old = item("wings", "weapon", WINGS, {}, "custom/test.svg");
  old.flags["foe-rpg"].natural = WINGS;
  pc.items.contents.push(manual, old);
  pc.createEmbeddedDocuments = async function(kind, data) {
    assert.equal(kind, "Item");
    const result = data.map(d => {
      const doc = item("auto-" + d.name, d.type, d.flags["foe-rpg"].catalog, d.system, d.img);
      doc.flags = d.flags;
      doc.name = d.name;
      writes.push([doc.id, "create"]);
      return doc;
    });
    this.items.contents.push(...result);
    return result;
  };
  const npc = actor("npc", item("scene", "weapon", "Test Shock Pistol", { specials: { disintegrate: "hit" } }, "custom/icon.webp"));
  const documents = collection(
    item("pistol", "weapon", "IC-5 5.56mm Pistol", { damage: "5d8 5d6" }),
    item("own", "armor", "Test armor", { effects: [{ type: "fireDt", value: 9 }] }));
  globalThis.game = {
    user: { isGM: true }, users: { activeGM: { isSelf: true } }, actors: collection(pc),
    scenes: collection({ tokens: collection({ actorLink: true, actor: pc }, { actorLink: false, actor: npc }) }),
    items: documents,
    settings: { get: (_, k) => values[k], set: async (_, k, v) => { completed.push(k); values[k] = v; } }
  };
  globalThis.Item = { implementation: { updateDocuments: async changes => update(documents, changes) } };
  globalThis.Actor = { implementation: { updateDocuments: async changes => update(game.actors, changes) } };
  return { pc, npc, documents, values, writes, completed };
}

const run = () => migrateLegacyItems(async () => cat);
for (const ed of ["1.22", "1.23"]) for (const looks of [true, false]) for (const house of [true, false]) {
  const { pc, npc, documents, writes, completed, values } = world(ed, looks, house);
  game.user.isGM = false;
  await run();
  game.user.isGM = true;
  game.users.activeGM.isSelf = false;
  await run();
  assert.deepEqual([writes, completed], [[], []]);
  game.users.activeGM.isSelf = true;
  await run();
  assert.deepEqual(completed, flags);
  assert.deepEqual(pc.items.contents.map(i => i.id), ["shock", "empty", "armor", "manual", "hooves", "wings", "auto-" + HORN]);
  assert.equal(pc.items.contents.at(-1).getFlag("foe-rpg", "natural"), HORN);
  assert.equal(pc.items.contents.at(-2).getFlag("foe-rpg", "natural"), WINGS);
  assert.equal(pc.items.contents[0].system.specials.shock, true);
  assert.equal(pc.items.contents[0].img, "test/pistol.svg");
  assert.equal(pc.img, "test/creature.svg");
  assert.equal(pc.prototypeToken.texture.src, "custom/token.webp");
  assert.equal(npc.items.contents[0].img, "custom/icon.webp");
  assert.equal(npc.items.contents[0].system.specials.disintegrate, "");
  assert.equal(npc.items.contents[0].system.specials.shock, true);
  assert.equal(pc.items.contents[3].system.damage, "5d8 5d6");
  assert.equal(documents.contents[0].system.damage, "5d8");
  assert.equal(documents.contents[1].system.effects[0].value, 9);
  assert.deepEqual(pc.items.contents[2].system.effects.map(e => e.type), ["custom", "fireDt"]);
  assert.ok(pc.items.contents.slice(0, 6).every(i => i.flags.other.keep));
  assert.deepEqual([values.rulesEdition, values.waLooks, values.waRules], [ed, looks, house]);
  writes.length = 0;
  await migrateLegacyItems(() => assert.fail("zbędne ładowanie katalogu"));
  assert.deepEqual(writes, []);
  for (const k of flags) delete values[k];
  await run();
  assert.deepEqual(writes, []);
}

// Anulowanie zapisu przez inny hook może dać pustą listę bez wyjątku.
for (const part of ["actorItem", "worldItem", "actor"]) {
  const { pc, completed } = world("1.23", true, true);
  const target = { actorItem: pc, worldItem: Item.implementation, actor: Actor.implementation }[part];
  const method = part === "actorItem" ? "updateEmbeddedDocuments" : "updateDocuments";
  const update = target[method];
  target[method] = async () => [];
  await assert.rejects(run(), /Incomplete/);
  assert.deepEqual(completed, flags.slice(0, { actorItem: 0, worldItem: 3, actor: 2 }[part]));
  target[method] = update;
  await run();
  assert.deepEqual(completed, flags);
}

const partial = world("1.22", false, false);
const send = Item.implementation.updateDocuments;
Item.implementation.updateDocuments = async () => { throw new Error("offline"); };
await assert.rejects(run(), /offline/);
assert.deepEqual(partial.completed, flags.slice(0, 3));
assert.equal(partial.pc.items.contents[2].system.effects.length, 2);
Item.implementation.updateDocuments = send;
partial.writes.length = 0;
await run();
assert.deepEqual(partial.writes, [["pistol", "system.damage"], ["auto-" + HORN, "create"]]);
assert.deepEqual(partial.completed, flags);

const transfer = world("1.23", false, true);
await migrateLegacyItems(async () => { game.users.activeGM.isSelf = false; return cat; });
assert.deepEqual([transfer.writes, transfer.completed], [[], []]);
// Tylko ostatni krok pozostał do wykonania. Nie zakładaj powodzenia na podstawie samego braku wyjątku.
function onlyNatural() {
  const state = world("1.23", true, false);
  for (const key of flags.slice(0, -1)) state.values[key] = true;
  return state;
}
for (const failure of ["offline", "missing", "reject", "partial", "role", "race", "ownership"]) {
  const { pc, writes, completed } = onlyNatural();
  const original = pc.createEmbeddedDocuments;
  if (failure === "reject") pc.createEmbeddedDocuments = async () => { throw new Error("offline"); };
  if (failure === "partial") pc.createEmbeddedDocuments = async () => [];
  const trial = () => migrateLegacyItems(async () => {
    if (failure === "offline") throw new Error("offline");
    if (failure === "missing") return { weapons: [] };
    if (failure === "role") game.users.activeGM = null;
    if (failure === "race") pc.system.race = "Earth Pony";
    if (failure === "ownership") pc.isOwner = false;
    return cat;
  });
  if (["reject", "offline", "missing", "partial"].includes(failure)) await assert.rejects(trial);
  else await trial();
  assert.deepEqual([writes, completed], [[], []], failure);
  pc.createEmbeddedDocuments = original;
  pc.isOwner = true;
  pc.system.race = "Unicorn";
  game.users.activeGM = { isSelf: true };
  await run();
  assert.deepEqual(completed, ["naturalWeaponsMigrated"]);
  assert.deepEqual(writes, [["auto-" + HORN, "create"]]);
}
const late = onlyNatural();
await migrateLegacyItems(async () => {
  late.pc.items.contents.push(item("late", "weapon", HORN, {}, "custom/late.svg"));
  return cat;
});
assert.deepEqual(late.writes, []);
assert.deepEqual(late.completed, ["naturalWeaponsMigrated"]);
// Jeden klient może równocześnie rozpocząć migrację i obsługę tej samej karty.
const overlap = onlyNatural();
const a = overlap.pc;
a.type = "npc";
a.items.contents.splice(a.items.contents.findIndex(i => i.id === "wings"), 1);
const added = a.createEmbeddedDocuments;
let resume;
const gate = new Promise(resolve => { resume = resolve; });
a.createEmbeddedDocuments = async function (...args) { await gate; return added.apply(this, args); };
const first = run();
const second = applyNaturalWeapons(a, "unicorn", async () => cat);
await new Promise(setImmediate);
resume();
await Promise.all([first, second]);
assert.deepEqual(overlap.writes, [["auto-" + HORN, "create"]]);
assert.deepEqual(overlap.completed, ["naturalWeaponsMigrated"]);

// Edycja rasy wymienia tylko automatyczne wpisy i dopiero po utworzeniu nowych.
a.deleteEmbeddedDocuments = async function (kind, ids) {
  assert.equal(kind, "Item");
  assert.deepEqual(ids, ["auto-" + HORN]);
  assert.ok(this.items.contents.some(i => i.getFlag("foe-rpg", "natural") === WINGS));
  this.items.contents.splice(this.items.contents.findIndex(i => ids.includes(i.id)), 1);
};
a.system.race = "Pegasus";
const before = a.items.contents.map(i => i.id);
a.createEmbeddedDocuments = async () => { throw new Error("offline"); };
await assert.rejects(applyNaturalWeapons(a, "", async () => cat), /offline/);
assert.deepEqual(a.items.contents.map(i => i.id), before);
a.createEmbeddedDocuments = added;
await applyNaturalWeapons(a, "", async () => cat);
assert.deepEqual(a.items.contents.map(i => i.id), ["shock", "empty", "armor", "manual", "hooves", "auto-" + WINGS]);
assert.equal(a.items.contents.at(-2).img, "custom/test.svg");
console.log("Migracje: 5 flag × 8 konfiguracji, role, przerwanie i wznowienie, naturalna broń OK");
