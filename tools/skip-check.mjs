// Node 22. Przeskok zapisany na czacie, zmiana sceny i ponowne otwarcie karty przez MG.
import assert from "node:assert/strict";
import { make, settings } from "./src/character-fixture.mjs";
const { handleSkip, settleSkip } = await import("../module/timeskip.mjs");
const { timeTick, skipInfo, freezeSkip, resolveSkip } = await import("../module/survival.mjs");
const F = "foe-rpg";
const day = 86400;
game.user = { id: "gm", isSelf: true, isGM: true };
game.users = Object.assign([game.user], { activeGM: game.user });
Object.assign(settings, { sleepRules: false, radiationChecks: false, survivalHunger: false, survivalThirst: false });
foundry.utils.deepClone = structuredClone;
foundry.utils.escapeHTML = String;
let dialog, answer, seq = 0;
const messages = [];
foundry.applications.api.DialogV2.wait = async opts => { dialog = opts.content; return answer; };
globalThis.fromUuid = async uuid => game.actors.find(a => a.uuid === uuid);
ChatMessage.getSpeaker = ({ actor }) => ({ alias: actor.name });
ChatMessage.create = async data => {
  const msg = { ...structuredClone(data), uuid: "ChatMessage." + ++seq, async update(patch) {
    if (patch.content != null) this.content = patch.content;
    this.flags[F].skip.state = patch[`flags.${F}.skip.state`];
    return this;
  } };
  messages.push(msg);
  return msg;
};
function subject(resist = 0, items = []) {
  const a = make({ items, flags: { survival: { day: 0, meals: 0 } } }, settings.rulesEdition);
  a.system.radResistTotal = resist;
  return Object.assign(a, { name: "Synthetic", uuid: "Actor." + ++seq, hasPlayerOwner: true,
    getFlag(ns, k) { return this.flags[ns][k]; },
    setFlag(ns, k, v) { return this.update({ [`flags.${ns}.${k}`]: v }); },
    async update(patch) {
      for (const [path, v] of Object.entries(patch)) {
        const keys = path.split("."), key = keys.pop();
        keys.reduce((o, k) => o[k], this)[key] = v;
      }
      return this;
    }
  });
}
function scene(actor, rate, taintWater = 0, provided = false) {
  const s = { flags: { [F]: { rads: { rate }, taintWater, provided } }, tokens: [], regions: [] };
  s.tokens.push({ actor, parent: s, regions: new Set() });
  game.scenes = { active: s };
  game.actors = [actor];
  return s;
}
async function defer(dt) {
  messages.length = 0;
  answer = null;
  game.time.worldTime = dt;
  await handleSkip(0, dt);
  const card = messages.find(m => m.flags?.[F]?.skip?.state === "open");
  assert.ok(card);
  return card;
}
function decide(a, food = "skip", rads = "count") {
  answer = { food: { [a.uuid]: food }, rads, love: "skip" };
}
const dose = a => a.system.resources.rads.value;
let cases = 0;
for (const rulesEdition of ["1.22", "1.23"]) for (const language of ["pl", "en"]) {
  for (const waRules of [false, true]) for (const waLooks of [false, true]) {
    Object.assign(settings, { rulesEdition, language, waRules, waLooks });
    for (const [rate, resist, expected] of [[8, 25, 6], [8, 26, 0], [20, 0, 20], [20, 50, 10], [20, 100, 0]]) {
      const a = subject(resist);
      scene(a, rate);
      const info = skipInfo(a, 0, 60);
      await timeTick(60, 60);
      assert.equal(dose(a), expected);
      assert.equal(info.rads, expected, "zapowiedź i zwykła minuta");
      const b = subject(resist);
      scene(b, rate);
      const original = JSON.parse(JSON.stringify(skipInfo(b, 0, 60)));
      const snap = await freezeSkip(b, 0, 60);
      scene(b, 100);
      b.system.radResistTotal = 0;
      await resolveSkip(b, snap, { food: "skip", rads: "count" }, { from: 0, to: 60, info: original });
      assert.equal(dose(b), expected, "dawka ze sceny i odporność z chwili przeskoku");
      cases++;
    }
    const a = subject(50), s = scene(a, 8);
    const region = { name: "Test", flags: { [F]: { rads: { rate: 12 } } } };
    s.regions.push(region);
    s.tokens.push({ actor: a, parent: s, regions: new Set([region]) });
    const msg = await defer(60);
    assert.equal(msg.flags[F].skip.infos[0].rads, 10);
    assert.match(dialog, /\+10\b/);
    scene(a, 100);
    a.system.radResistTotal = 0;
    a.system.resources.rads.value = 7;
    decide(a);
    await settleSkip(msg);
    await settleSkip(msg);
    assert.equal(dose(a), 17);
    assert.equal(msg.flags[F].skip.state, "done");
    const b = subject();
    scene(b, 0, 1.75);
    settings.survivalHunger = true;
    const water = await defer(day);
    scene(b, 100, 3.5);
    decide(b, "provided");
    await settleSkip(water);
    assert.equal(dose(b), 0);
    assert.equal(b.flags[F].taint.acc, 0.25);
    settings.survivalHunger = false;
  }
}

// Stare karty zapisywały rate, ale nie odporność i wodę. Otwarcie nie zmienia źródłowej wiadomości.
for (const language of ["pl", "en"]) {
  settings.language = language;
  const a = subject(50);
  scene(a, 20);
  const old = await defer(60);
  const info = old.flags[F].skip.infos[0];
  delete info.radResist;
  delete info.taintWater;
  info.rads = 20;
  const original = structuredClone(old.flags);
  scene(a, 100);
  await settleSkip(old);
  assert.match(dialog, language === "pl" ? /Starsza karta/ : /Older card/);
  assert.match(dialog, /\+10\b/);
  assert.deepEqual(old.flags, original);
  decide(a);
  await settleSkip(old);
  assert.equal(dose(a), 10);
}

// Reszta ułamkowa jest wspólna dla zwykłego kroku i zaakceptowanego przeskoku.
// Odrzucenie dawki, sprawdzanie podglądu i nieudany zapis nie zużywają jej.
const fraction = subject(50);
scene(fraction, 30);
await timeTick(1, 1);
const ignored = await defer(3);
decide(fraction, "skip", "skip");
await settleSkip(ignored);
assert.equal(dose(fraction), 0);
const accepted = await defer(3);
assert.equal(accepted.flags[F].skip.infos[0].rads, 1);
await settleSkip(accepted);
decide(fraction);
await settleSkip(accepted);
assert.equal(dose(fraction), 1);
await timeTick(8, 2);
assert.equal(dose(fraction), 1);
const originalUpdate = fraction.update;
fraction.update = async () => { throw Error("synthetic write"); };
await assert.rejects(timeTick(10, 2), /synthetic write/);
fraction.update = originalUpdate;
await timeTick(10, 2);
assert.equal(dose(fraction), 2);

// Osada z automatycznym wyżywieniem również stosuje odporność z podglądu.
const automatic = subject(50);
scene(automatic, 20, 0, true);
await handleSkip(0, 60);
assert.equal(dose(automatic), 10);
assert.equal(messages.at(-1).flags[F].skip.state, "done");
assert.equal(cases, 80);
console.log("Przeskoki: 80 porównań z upływem czasu, scena i regiony, zmiana pancerza, woda, osada, starsze wiadomości, reszty i błąd zapisu OK");
