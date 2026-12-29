/** MIG-01/MIG-10: prawdziwe rejestracje, hook ready i akcje ApplicationV2 bez danych świata. */
import assert from "node:assert/strict";
import { edition } from "../module/editions/world.mjs";
import { rules } from "../module/edition.mjs";
import * as legacy from "../module/almanac.mjs";

assert.equal(edition(), "1.22");
assert.equal(legacy.edition, edition);
let ready, shown, confirm, reloads, writes, warnings;
const registered = new Map();
class App {
  render() { shown = this; }
  async close() {}
}
globalThis.foundry = {
  applications: { api: { ApplicationV2: App, DialogV2: { confirm: async () => confirm } } },
  utils: { escapeHTML: String, debouncedReload: () => { reloads++; } }
};
globalThis.Hooks = { on() {}, once(k, fn) { if (k === "ready") ready = fn; } };
globalThis.ui = { notifications: { warn() { warnings++; }, info() {} } };
globalThis.window = { location: { reload() { reloads++; } } };
const { FoeProtocol, registerProtocol, lockEdition } = await import("../module/protocol.mjs");
const actions = FoeProtocol.DEFAULT_OPTIONS.actions;
function world(initial = {}, { gm = true, active = true } = {}) {
  const values = { ...initial };
  writes = [];
  warnings = reloads = 0;
  shown = null;
  confirm = false;
  globalThis.game = {
    user: { isGM: gm, name: "Test" }, users: { activeGM: { isSelf: active } }, i18n: { lang: "en" },
    settings: {
      register(ns, key, cfg) { registered.set(key, cfg); }, registerMenu() {},
      get(ns, key) { return values[key] ?? registered.get(key)?.default; },
      async set(ns, key, value) {
        assert.equal(ns, "foe-rpg");
        writes.push(key);
        values[key] = value;
        registered.get(key)?.onChange?.(value);
      },
      storage: new Map([["world", { getSetting: key => Object.hasOwn(values, key.split(".")[1]) ? { key } : undefined }]])
    }
  };
  registerProtocol();
  return values;
}

const fresh = world();
await ready();
assert.equal(fresh.rulesEdition, "1.23");
assert.equal(shown.pick, "1.23");
await ready();
assert.equal(shown.unlocked, true);
await actions.save.call(shown);
assert.equal(fresh.rulesEditionLocked, true);
assert.equal(fresh.protocolSet, true);
await ready();
assert.equal(JSON.parse(fresh.rulesEditionLog).length, 1);
assert.equal(writes.filter(k => k === "rulesEdition").length, 1);

// Brak wybranego MG nie daje uprawnień każdemu MG. Zmiana roli podczas zapisu kończy start.
for (const activeGM of [null, undefined, {}]) {
  world();
  game.users.activeGM = activeGM;
  await ready();
  assert.deepEqual(writes, []);
  assert.equal(shown, null);
}
world();
const write = game.settings.set;
game.settings.set = async (...args) => { await write(...args); game.users.activeGM = null; };
await ready();
assert.deepEqual(writes, ["rulesEdition"]);
assert.equal(shown, null);

// Brak dostępu do ustawień i uszkodzona historia nie są dowodem nowej instalacji.
for (const storage of [null, {}, { getSetting() { throw new Error("Offline"); } }]) {
  world();
  game.settings.storage.set("world", storage);
  await ready();
  assert.deepEqual(writes, []);
  assert.equal(warnings, 1);
}
for (const invalid of ["{", "null", "{}"]) {
  const values = world({ rulesEditionLog: invalid });
  await ready();
  const app = new FoeProtocol();
  app.pick = "1.23";
  app.looks = true;
  await actions.save.call(app);
  assert.deepEqual(writes, []);
  assert.equal(values.rulesEditionLog, invalid);
  assert.equal(warnings, 2);
}
for (const key of ["waLooks", "waRules", "specialsMigrated", "naturalWeaponsMigrated"]) {
  world({ [key]: true });
  await ready();
  assert.equal(edition(), "1.22", key);
  assert.equal(shown, null);
}
world();
game.settings.storage.set("world", { contents: [{ key: "foe-rpg.savedOption" }] });
await ready();
assert.equal(edition(), "1.22");
world();
game.settings.storage.set("world", { contents: [{ key: "core.option" }] });
await ready();
assert.equal(edition(), "1.23");

for (const name of ["actors", "scenes", "journal", "items", "tables", "playlists", "folders", "macros", "cards", "combats", "messages"]) {
  const existing = world();
  game[name] = { size: 1 };
  await ready();
  assert.equal(edition(), "1.22", name);
  assert.equal(existing.rulesEditionLocked, true);
  assert.equal(shown, null);
}
for (const state of [{ rulesEditionLocked: true }, { rulesEdition: "1.22" }, { protocolSet: true }, { rulesEditionLog: "[{}]" }]) {
  world(state);
  await ready();
  assert.equal(edition(), "1.22");
  assert.ok(!writes.includes("rulesEdition"));
}
for (const opts of [{ gm: false }, { active: false }]) {
  world({}, opts);
  await ready();
  assert.deepEqual(writes, []);
  if (opts.gm === false) {
    await lockEdition("1.23", "1.22");
    await actions.save.call(new FoeProtocol());
    assert.deepEqual(writes, []);
  }
}
world({ rulesEdition: "9.99" });
await ready();
await actions.save.call(new FoeProtocol());
assert.equal(rules().id, "1.22");
assert.equal(warnings, 2);
assert.deepEqual(writes, []);
game.settings.get = () => { throw new Error("not registered"); };
assert.equal(edition(), "1.22");
let reads = 0;
game.settings.get = () => ++reads === 1 ? "1.23" : "1.22";
assert.equal(edition(), "1.23");
assert.equal(reads, 1);

const locked = { rulesEdition: "1.22", rulesEditionLocked: true, protocolSet: true };
for (const ed of ["1.22", "1.23"]) for (const waLooks of [false, true]) for (const waRules of [false, true]) {
  const values = world({ ...locked, rulesEdition: ed, waLooks, waRules });
  const app = new FoeProtocol();
  const html = await app._renderHTML();
  assert.ok(html.includes(`data-part="looks" role="switch" aria-checked="${waLooks}"`));
  assert.ok(html.includes(`data-part="rules" role="switch" aria-checked="${waRules}"`));
  await actions.save.call(app);
  assert.deepEqual(writes, []);
  assert.equal(values.waRules, waRules);
  assert.equal(values.waLooks, waLooks);
}

const values = world({ ...locked, waLooks: true, waRules: false, rulesEditionLog: JSON.stringify(Array(50).fill({})) });
const app = new FoeProtocol();
actions.pick.call(app, null, { dataset: { ed: "1.23" } });
assert.equal(app.pick, "1.22");
await actions.unlock.call(app);
assert.equal(app.pick, "1.22");
confirm = true;
await actions.unlock.call(app);
assert.equal(app.pick, "1.23");
await actions.save.call(app);
assert.deepEqual(writes, ["rulesEdition", "rulesEditionLog"]);
assert.equal(rules().id, "1.23");
const log = JSON.parse(values.rulesEditionLog);
assert.equal(log.length, 50);
assert.deepEqual([log.at(-1).from, log.at(-1).to], ["1.22", "1.23"]);
assert.equal(values.waRules, false);
await lockEdition("1.23", "1.22");
assert.equal(writes.length, 2);
await lockEdition("1.22", "1.23");
assert.equal(rules().id, "1.22");

const mixed = world({ ...locked, waLooks: true, waRules: false });
const toggled = new FoeProtocol();
actions.almanac.call(toggled, null, {
  dataset: { part: "rules" }, setAttribute() {}, closest: () => ({ classList: { toggle() {} } })
});
await actions.save.call(toggled);
assert.deepEqual(writes, ["waRules"]);
assert.equal(mixed.waLooks, true);
assert.equal(mixed.waRules, true);
assert.equal(reloads, 0);
const stale = new FoeProtocol();
mixed.waRules = false;
await actions.save.call(stale);
assert.equal(warnings, 1);
assert.equal(mixed.waRules, false);
console.log("Protokół: start świata, blokada, role MG/gracz, obie edycje i 8 konfiguracji Almanachu OK");
