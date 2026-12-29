/** MIG-11. Syntetyczne kolekcje, flagi, tokeny i zapis częściowy w obu profilach. */
import assert from "node:assert/strict";
import { migrateLegacyItems } from "../module/migrations/legacy-items.mjs";

const cat = {
  weapons: [{ name: "Test Shock Pistol", icon: "test/pistol.svg" }, { name: "Blank" }],
  armor: [{ name: "Test armor", effects: [{ type: "fireDt", value: 1 }] }],
  bestiary: [{ name: "Test creature", icon: "test/creature.svg" }]
};
const flags = ["specialsMigrated", "shockMigrated", "listIconsMigrated", "armorFireMigrated"];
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
  };
  function actor(id, ...items) {
    return {
      id, items: collection(...items), img: "icons/svg/mystery-man.svg", prototypeToken: { texture: { src: "custom/token.webp" } },
      flags: { "foe-rpg": { bestiary: "Test creature" } },
      async updateEmbeddedDocuments(kind, changes) { assert.equal(kind, "Item"); update(this.items, changes); }
    };
  }
  const pc = actor("pc",
    item("shock", "weapon", "Test Shock Pistol", { specials: {} }),
    item("empty", "weapon", "Blank", { specials: {} }),
    item("armor", "armor", "Test armor", { effects: [{ type: "custom" }] }),
    item("manual", "weapon", "Custom", { damage: "5d8 5d6" }));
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
  assert.deepEqual(pc.items.contents.map(i => i.id), ["shock", "empty", "armor", "manual"]);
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
  assert.ok(pc.items.contents.every(i => i.flags.other.keep));
  assert.deepEqual([values.rulesEdition, values.waLooks, values.waRules], [ed, looks, house]);
  writes.length = 0;
  await migrateLegacyItems(() => assert.fail("zbędne ładowanie katalogu"));
  assert.deepEqual(writes, []);
  for (const k of flags) delete values[k];
  await run();
  assert.deepEqual(writes, []);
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
assert.deepEqual(partial.writes, [["pistol", "system.damage"]]);
assert.deepEqual(partial.completed, flags);

const transfer = world("1.23", false, true);
await migrateLegacyItems(async () => { game.users.activeGM.isSelf = false; return cat; });
assert.deepEqual([transfer.writes, transfer.completed], [[], []]);
console.log("Migracje: 4 flagi × 8 konfiguracji, role, utrata roli, przerwanie i ponowne wykonanie OK");
