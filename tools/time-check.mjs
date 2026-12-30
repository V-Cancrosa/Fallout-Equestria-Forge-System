// Node 22. Prawdziwe procedury updateWorldTime z syntetycznymi dokumentami i kontrolowaną kolejnością zapisów.
import assert from "node:assert/strict";
import { setImmediate as flush } from "node:timers/promises";
import { make, settings } from "./src/character-fixture.mjs";
const { registerTimeSkipHooks, settleSkip } = await import("../module/timeskip.mjs");
const { registerChemHooks } = await import("../module/chems.mjs");
const { registerCyberHooks } = await import("../module/cyber.mjs");
const F = "foe-rpg";
function listener(register) {
  let tick;
  Hooks.on = (k, cb) => { if (k === "updateWorldTime") tick = cb; };
  register();
  assert.equal(typeof tick, "function");
  return tick;
}
const chems = listener(registerChemHooks), cyber = listener(registerCyberHooks), time = listener(registerTimeSkipHooks);
const messages = [];
game.user = { id: "gm", isGM: true, isSelf: true };
game.users = Object.assign([game.user], { activeGM: game.user });
foundry.utils.escapeHTML = String;
foundry.utils.deepClone = structuredClone;
ChatMessage.getSpeaker = ({ actor }) => ({ alias: actor.name });
ChatMessage.create = async data => { data.uuid = `ChatMessage.synthetic${messages.length}`; messages.push(data); return data; };
Object.assign(settings, { timeSkipHours: 0, sleepRules: false, radiationChecks: false });
const writes = [];
function subject(id, items = []) {
  const a = make({ items, flags: { survival: { day: 0 } } }, settings.rulesEdition);
  return Object.assign(a, { name: id, uuid: id, hasPlayerOwner: true,
    getFlag(ns, k) { return this.flags[ns][k]; },
    setFlag(ns, k, v) { return this.update({ [`flags.${ns}.${k}`]: v }); },
    async update(patch) {
      writes.push(this.uuid);
      await this.beforeWrite?.(patch);
      for (const [path, v] of Object.entries(patch)) {
        const keys = path.split("."), key = keys.pop();
        keys.reduce((o, k) => o[k], this)[key] = v;
      }
    }
  });
}
function doses(id) {
  const a = subject(id);
  a.flags[F].chems = [{ name: "Alpha", until: 10 }, { name: "Beta", until: 20 }, { name: "Gamma", until: 0 }];
  return a;
}
async function overlap(tick, actor, step) {
  messages.length = writes.length = 0;
  game.actors = [actor];
  const gate = Promise.withResolvers();
  actor.beforeWrite = () => { delete actor.beforeWrite; return gate.promise; };
  const first = tick(step, step);
  await flush();
  assert.equal(writes.length, 1, "pierwszy zapis musi być w toku");
  const second = tick(step * 2, step);
  await flush();
  gate.resolve();
  await Promise.all([first, second]);
  await flush();
}
const implant = () => ({ type: "feature", name: "Fixture", system: { kind: "implant", cyber: { regen: 1 } } });
for (const rulesEdition of ["1.22", "1.23"]) for (const on of [false, true]) {
  Object.assign(settings, { rulesEdition, waLooks: on, waRules: on });
  const a = doses("A");
  await overlap(chems, a, 10);
  const c = { active: a.flags[F].chems.map(x => x.name), announced: messages.map(m => m.content.match(/Alpha|Beta/g)) };
  const b = subject("B", [implant()]);
  b.system.locations.torso.wounds = 2;
  await overlap(cyber, b, 1800);
  const u = subject("U");
  await overlap(time, u, 1800);
  assert.deepEqual({ ...c, wounds: b.system.locations.torso.wounds, repair: b.flags[F].cyberRegen.phoenix,
    strain: u.system.resources.strain.value, carry: u.flags[F].strainCarry }, {
    active: ["Gamma"], announced: [["Alpha"], ["Beta"]], wounds: 1, repair: 0, strain: 1, carry: 0
  }, rulesEdition + " / Almanach " + on);
}

// Zapis dziennika promieniowania może wyprzedzić kolejny krok tego samego zegara.
const { registerSurvivalHooks } = await import("../module/survival.mjs");
let onUpdate;
Hooks.on = (k, cb) => { if (k === "updateActor") onUpdate = cb; };
registerSurvivalHooks();
Object.assign(settings, { radiationChecks: true, gmConfirm: true });
foundry.utils.getProperty = (o, path) => path.split(".").reduce((v, k) => v?.[k], o);
const exposed = subject("X"), log = Promise.withResolvers();
exposed.flags[F].radlog = { lethal: 1 };
exposed.beforeWrite = () => log.promise;
game.actors = [exposed];
messages.length = 0;
onUpdate(exposed, { flags: exposed.flags });
await flush();
const elapsed = time(120, 120);
await flush();
log.resolve();
await elapsed;
await flush();
assert.equal(messages.length, 1);
assert.equal(messages[0].flags[F].confirm.kind, "rad-lethal");
assert.equal(exposed.flags[F].strainCarry, 120);

// Zmiana aktywnego MG w trakcie zapisu. Nie wznawiamy zaległej kolejki na poprzednim kliencie.
const otherGM = { id: "other", isGM: true, isSelf: false };
messages.length = writes.length = 0;
const a = doses("A"), b = doses("B"), gate = Promise.withResolvers();
game.actors = [a, b];
a.beforeWrite = () => gate.promise;
const first = chems(10, 10), second = chems(20, 10);
await flush();
game.users.activeGM = otherGM;
gate.resolve();
await Promise.all([first, second]);
await Promise.all([time(30, 10), cyber(30, 10), chems(30, 10)]);
assert.deepEqual(writes, ["A"]);
assert.equal(messages.length, 0);
game.users.activeGM = game.user;
game.user.isGM = false;
await chems(20, 10);
assert.deepEqual(writes, ["A"]);
game.user.isGM = true;

// Błąd dokumentu nie blokuje kolejnego aktora. Błąd całego zdarzenia nie zrywa kolejki.
const report = console.error, errors = [];
try {
  console.error = (...args) => errors.push(args.at(-1)?.message);
  a.beforeWrite = () => { throw Error("synthetic document"); };
  await chems(20, 10);
  assert.deepEqual(b.flags[F].chems.map(c => c.name), ["Gamma"]);
  delete a.beforeWrite;
  game.actors = { [Symbol.iterator]() { throw Error("synthetic collection"); } };
  await chems(20, 0);
  game.actors = [a, b];
  await chems(20, 0);
  await chems(20, 0);
  assert.equal(messages.length, 2);
  assert.deepEqual(a.flags[F].chems.map(c => c.name), ["Gamma"]);
  assert.deepEqual(errors, ["synthetic document", "synthetic collection"]);
} finally { console.error = report; }

// Otwarty dialog przeskoku nie zatrzymuje małych kroków. Po zmianie MG karta pozostaje otwarta.
const player = subject("U");
game.actors = [player];
globalThis.fromUuid = async uuid => uuid === player.uuid ? player : null;
settings.timeSkipHours = 1;
settings.survivalHunger = true;
let dialogs = 0, choice = Promise.withResolvers();
foundry.applications.api.DialogV2.wait = () => { dialogs++; return choice.promise; };
const decision = { food: { U: "skip" }, rads: "skip", love: "skip" };
messages.length = 0;
const skipEvent = time(86400, 86400);
await flush();
assert.equal(dialogs, 1);
const msg = messages[0], states = [];
msg.update = async patch => {
  await flush();
  const state = patch[`flags.${F}.skip.state`];
  states.push(state);
  msg.flags[F].skip.state = state;
};
const small = time(86500, 100);
await flush();
assert.equal(player.flags[F].strainCarry, 100);
assert.equal(await settleSkip(msg), null);
assert.equal(dialogs, 1);
game.users.activeGM = otherGM;
choice.resolve(decision);
await Promise.all([small, skipEvent]);
await flush();
assert.deepEqual(states, []);
assert.equal(msg.flags[F].skip.state, "open");
game.users.activeGM = game.user;

// „Później” zwalnia lokalną blokadę. Cofnięcie uprawnień przed zatwierdzeniem nie zmienia karty.
choice = Promise.withResolvers();
const later = settleSkip(msg);
choice.resolve(null);
await later;
choice = Promise.withResolvers();
const lost = settleSkip(msg);
await flush(); // odbierz dane aktora i otwórz okno przed zmianą roli
game.user.isGM = false;
choice.resolve(decision);
await lost;
game.user.isGM = true;
assert.deepEqual(states, []);
choice = Promise.withResolvers();
const pending = settleSkip(msg), duplicate = settleSkip({ ...msg });
choice.resolve(decision);
await Promise.all([pending, duplicate]);
await settleSkip(msg);
assert.equal(dialogs, 4);
assert.deepEqual(states, ["busy", "done"]);
console.log("OK — równoległe zmiany czasu (1.22/1.23 × Almanach wył./wł.), chemia, samonaprawa, strain, zmiana MG, błędy i rozliczenie przeskoku.");
