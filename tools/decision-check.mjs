// Node 22. Próba kart MG na opóźnionych zapisach, bez świata Foundry.
import assert from "node:assert/strict";
import { setImmediate as flush } from "node:timers/promises";
import { settings } from "./src/character-fixture.mjs";
const { deadly, registerConfirmAction, registerConfirmHooks, resolveConfirm } = await import("../module/confirm.mjs");
const F = "foe-rpg";
const actor = { name: "Synthetic", uuid: "Actor.synthetic", documentName: "Actor" };
const warnings = [];
ui.notifications.warn = note => warnings.push(note);
foundry.utils.escapeHTML = String;
game.user = { id: "gm", isGM: true };
game.users = [game.user, { id: "player", isGM: false }];
globalThis.fromUuid = async uuid => uuid === actor.uuid ? actor : null;
let seq = 0;
ChatMessage.getSpeaker = () => ({ alias: actor.name });
ChatMessage.create = async data => ({
  ...data, uuid: "ChatMessage." + ++seq, history: [],
  async update(patch) {
    await flush();
    const state = patch[`flags.${F}.confirm.state`];
    this.flags[F].confirm.state = state;
    this.content = patch.content;
    this.history.push(state);
    return this;
  }
});
let applied = 0;
registerConfirmAction("test", async (a, data) => {
  assert.equal(a, actor);
  assert.equal(data.n, 2);
  await flush();
  applied++;
  return "success";
});
const create = () => deadly(actor, "test", { n: 2 }, { title: "Test" });
for (const rulesEdition of ["1.22", "1.23"]) for (const waRules of [false, true]) for (const language of ["en", "pl"]) {
  Object.assign(settings, { rulesEdition, waRules, language, gmConfirm: true });
  const a = await create();
  assert.deepEqual(a.whisper, ["gm"]);
  const before = applied;
  assert.deepEqual(await Promise.all([resolveConfirm(a, true), resolveConfirm({ ...a }, true), resolveConfirm(a, false)]), ["success", null, null]);
  await resolveConfirm(a, true);
  assert.equal(applied, before + 1);
  assert.deepEqual(a.history, ["busy", "played"]);
  assert.ok(a.content.includes(language === "pl" ? "Rozegrane." : "Played out."));
  assert.ok(!a.content.includes("foeConfirmPlay"));
  const b = await create();
  b.flags[F].confirm.actorUuid = "Actor.deleted";
  await resolveConfirm(b, true);
  assert.equal(b.flags[F].confirm.state, "open");
  assert.ok(warnings.at(-1).includes(language === "pl" ? "otwarta" : "remains open"));
  await Promise.all([resolveConfirm(b, false), resolveConfirm(b, true)]);
  assert.deepEqual(b.history, ["skipped"]);
  assert.equal(applied, before + 1);
  settings.gmConfirm = false;
  assert.equal(await create(), "success");
  assert.equal(applied, before + 2);
}
settings.gmConfirm = true;
const before = applied;
const lost = await create();
const request = resolveConfirm(lost, true);
game.user.isGM = false;
await request;
await resolveConfirm(lost, false);
assert.deepEqual(lost.history, []);
game.user.isGM = true;
const stale = await create();
const started = resolveConfirm(stale, true);
stale.flags[F].confirm.state = "skipped";
await started;
assert.deepEqual(stale.history, []);
const veto = await create();
veto.update = async () => null;
await resolveConfirm(veto, true);
assert.equal(applied, before);

// Nieznany typ zachowuje kartę i przyciski. Ten sam widok działa po przywróceniu akcji.
let render;
Hooks.on = (event, fn) => { if (event === "renderChatMessageHTML") render = fn; };
registerConfirmHooks();
globalThis.HTMLElement = class {};
const button = () => ({ addEventListener(event, callback) { this[event] = callback; } });
const buttons = [button(), button()];
const box = { querySelectorAll: () => buttons, querySelector: s => buttons[s.includes("Play") ? 0 : 1] };
const missing = await deadly(actor, "unknown");
render(missing, [{ querySelector: () => box }]);
await buttons[0].click({ preventDefault() {} });
assert.deepEqual(missing.history, []);
assert.ok(buttons.every(b => b.disabled === false));
registerConfirmAction("unknown", async () => { applied++; });
await buttons[0].click({ preventDefault() {} });
assert.equal(applied, before + 1);

// Odmowa zapisu przed wykonaniem pozwala ponowić próbę. Po częściowym skutku nie powtarzamy akcji.
const refused = await create();
const write = refused.update;
refused.update = async () => { throw Error("synthetic write"); };
await assert.rejects(resolveConfirm(refused, true), /synthetic write/);
assert.equal(applied, before + 1);
refused.update = write;
await resolveConfirm(refused, true);
assert.equal(applied, before + 2);
registerConfirmAction("partial", async () => { applied++; throw Error("synthetic action"); });
const partial = await deadly(actor, "partial");
await assert.rejects(resolveConfirm(partial, true), /synthetic action/);
assert.deepEqual(partial.history, ["busy", "incomplete"]);
assert.match(partial.content, /Przerwano/);
await resolveConfirm(partial, true);
assert.equal(applied, before + 3);
const failedFinal = await create();
failedFinal.update = async function(patch) {
  if (this.history.length) throw Error("synthetic final");
  return write.call(this, patch);
};
await assert.rejects(resolveConfirm(failedFinal, true), /synthetic final/);
await resolveConfirm(failedFinal, true);
assert.deepEqual(failedFinal.history, ["busy"]);
assert.equal(applied, before + 4);
// Akcja systemowa. Dwa widoki tej samej karty nie mogą nadać dwóch przedmiotów.
const { registerPink } = await import("../module/pink.mjs");
game.settings.register = () => {};
Object.assign(settings, { waRules: true, pinkCloud: true, pinkResist: true });
registerPink();
actor.items = [];
actor.createEmbeddedDocuments = async (type, items) => {
  assert.equal(type, "Item");
  await flush();
  actor.items.push(...items);
};
const pink = await deadly(actor, "pink-resist");
await Promise.all([resolveConfirm(pink, true), resolveConfirm({ ...pink }, true)]);
assert.deepEqual(actor.items.map(i => i.flags[F].pink), ["resist"]);
assert.deepEqual(pink.history, ["busy", "played"]);
// Stara karta otwarta przed zmianą ustawień. Decyzję można odroczyć lub pominąć.
// Testujemy wyłączenie przed kliknięciem, podczas odczytu aktora i przy zapisie stanu „busy”.
let scenarios = 0;
for (const rulesEdition of ["1.22", "1.23"]) for (const language of ["pl", "en"]) for (const waLooks of [false, true]) {
  Object.assign(settings, { rulesEdition, language, waLooks });
  for (const key of ["waRules", "pinkCloud", "pinkResist"]) {
    for (const when of ["click", "read", "write"]) {
      actor.items = [];
      const msg = await deadly(actor, "pink-resist"), original = msg.content;
      const update = msg.update;
      if (when === "click") settings[key] = false;
      if (when === "write") msg.update = async function(patch) {
        if (patch[`flags.${F}.confirm.state`] === "busy") settings[key] = false;
        return update.call(this, patch);
      };
      const pending = resolveConfirm(msg, true);
      if (when === "read") settings[key] = false;
      await pending;
      const label = [rulesEdition, language, waLooks, key, when].join("/");
      assert.equal(actor.items.length, 0, label);
      assert.equal(msg.flags[F].confirm.state, "open", label);
      assert.equal(msg.content, original, label);
      assert.deepEqual(msg.history, when === "write" ? ["busy", "open"] : [], label);
      assert.ok(warnings.at(-1).includes(language === "pl" ? "wyłączona" : "disabled"));
      settings[key] = true;
      msg.update = update;
      await resolveConfirm(msg, true);
      assert.deepEqual(actor.items.map(i => i.flags[F].pink), ["resist"], label);
      assert.equal(msg.flags[F].confirm.state, "played", label);
      scenarios++;
    }
    const skip = await deadly(actor, "pink-resist");
    settings[key] = false;
    await resolveConfirm(skip, false);
    assert.deepEqual(skip.history, ["skipped"]);
    settings.gmConfirm = false;
    actor.items = [];
    await deadly(actor, "pink-resist");
    assert.equal(actor.items.length, 0);
    settings[key] = settings.gmConfirm = true;
  }
}
assert.equal(scenarios, 72);
console.log("Decyzje MG: 1.22/1.23, PL/EN, brak aktora i akcji, dwa widoki, utrata roli, błędy zapisu i 72 zmiany ustawień chmury OK");
