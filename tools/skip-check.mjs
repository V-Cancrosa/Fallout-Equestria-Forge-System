// Node 22. Przeskok zapisany na czacie, zmiana sceny i ponowne otwarcie karty przez MG.
import assert from "node:assert/strict";
import { make, settings } from "./src/character-fixture.mjs";
const { handleSkip, settleSkip } = await import("../module/timeskip.mjs");
const { timeTick, skipInfo, freezeSkip, resolveSkip } = await import("../module/survival.mjs");
const F = "foe-rpg";
const day = 86400;
game.user = { id: "gm", isSelf: true, isGM: true };
game.users = Object.assign([game.user], { activeGM: game.user });
Object.assign(settings, { sleepRules: false, radiationChecks: false, survivalHunger: false, survivalDehydration: false });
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

// Otwarta wiadomość nie jest rezerwacją ekwipunku. Nie wolno rozliczyć innego posiłku niż w oknie.
const warnings = [];
ui.notifications.warn = m => warnings.push(m);
function ration(id, n = 0) {
  return { id, name: id, type: "gear", flags: { [F]: {} },
    system: { qty: 1, category: "food", description: `Diet: any. Does not heal. Rads: ${n}` },
    async update(p) { this.system.qty = p["system.qty"]; return this; } };
}
const wait = foundry.applications.api.DialogV2.wait;
async function whileChoosing(msg, change) {
  foundry.applications.api.DialogV2.wait = async opts => { change(); return wait(opts); };
  try { await settleSkip(msg); } finally { foundry.applications.api.DialogV2.wait = wait; }
}
settings.survivalHunger = true;
for (const rulesEdition of ["1.22", "1.23"]) for (const language of ["pl", "en"]) {
  for (const waRules of [false, true]) {
    Object.assign(settings, { rulesEdition, language, waRules });
    const eater = subject();
    scene(eater, 0);
    eater.items = [ration("Original"), ration("Replacement", 20)];
    const msg = await defer(day);
    const saved = structuredClone(msg.flags);
    eater.items.shift();
    await settleSkip(msg);
    assert.ok(dialog.includes(language === "pl" ? 'aria-label="Decyzja dla postaci Synthetic"' : 'aria-label="Decision for Synthetic"'));
    assert.ok(dialog.includes("Replacement") && !dialog.includes("Original"));
    assert.match(dialog, /20 rad/);
    assert.deepEqual(msg.flags, saved);
    decide(eater, "supplies");
    await whileChoosing(msg, () => { eater.items[0].flags[F].taint = 0.25; });
    assert.equal(msg.flags[F].skip.state, "open");
    assert.equal(eater.items[0].system.qty, 1);
    assert.equal(dose(eater), 0);
    assert.equal(eater.flags[F].taint, undefined);
    assert.ok(warnings.at(-1).includes(language === "pl" ? "zapasy" : "supplies"));
    await settleSkip(msg);
    assert.ok(dialog.includes(language === "pl" ? "0,25" : "0.25"));
    assert.equal(dose(eater), 20);
    assert.equal(eater.items[0].system.qty, 0);
    assert.equal(eater.flags[F].taint.acc, 0.25);
    assert.equal(msg.flags[F].skip.state, "done");
  }
}

// Zmiana drugiej postaci przed zatwierdzeniem nie zużywa zapasów pierwszej.
settings.language = "en";
const one = subject(), two = subject();
one.name = 'Unit "A"';
two.name = "Unit B";
scene(one, 0);
game.actors.push(two);
one.items = [ration("One")];
two.items = [ration("Two")];
const group = await defer(day);
assert.match(dialog, /aria-label="Decision for Unit &quot;A&quot;"/);
assert.match(dialog, /aria-label="Decision for Unit B"/);
assert.equal((dialog.match(/scope="col"/g) ?? []).length, 5);
answer = { food: { [one.uuid]: "supplies", [two.uuid]: "supplies" }, rads: "skip", love: "skip" };
await whileChoosing(group, () => { two.items[0] = ration("Three"); });
assert.equal(group.flags[F].skip.state, "open");
assert.equal(one.items[0].system.qty, 1);
assert.equal(two.items[0].system.qty, 1);
answer.food[two.uuid] = "skip";
await whileChoosing(group, () => { two.items = []; });
assert.equal(one.items[0].system.qty, 0);
assert.equal(group.flags[F].skip.state, "done");
// Ponowne napełnienie tej samej manierki. Zmiana płynu nie zmienia id przedmiotu.
settings.survivalHunger = false;
settings.survivalDehydration = true;
for (const n of [1, 3]) {
  const carrier = subject();
  scene(carrier, 0);
  carrier.flags[F].thirst = { until: 0, base: 0, max: 0, seen: 0 };
  const bottle = { id: "bottle", name: "Synthetic", type: "gear", system: { qty: 1, category: "other" },
    flags: { [F]: { capacity: 4, water: { n, name: "Liquid", desc: "Does not heal.", taint: 0 } } },
    async update(p) { this.flags[F].water = p[`flags.${F}.water`]; return this; },
    async unsetFlag(ns, k) { delete this.flags[ns][k]; return this; } };
  carrier.items = [bottle];
  const msg = await defer(21600);
  decide(carrier, "supplies");
  await whileChoosing(msg, () => { bottle.flags[F].water.desc = "Does not heal. Rads: 3"; });
  assert.equal(msg.flags[F].skip.state, "open");
  assert.equal(bottle.flags[F].water.n, n);
  assert.equal(dose(carrier), 0);
  await settleSkip(msg);
  assert.equal(dose(carrier), 3);
  assert.equal(bottle.flags[F].water?.n ?? 0, n - 1);
  assert.equal(bottle.system.qty, 1);
  assert.equal(msg.flags[F].skip.state, "done");
}
console.log("Zapasy: podgląd po zmianie ekwipunku, dawka, skażenie i weryfikacja całej grupy przed zapisem OK");

// Odmowa lub błąd zapisu po stronie dokumentu. Nie nakładaj efektów niezjedzonego posiłku.
settings.survivalHunger = true;
settings.survivalDehydration = false;
const log = console.error, errors = [];
try {
  console.error = (...args) => errors.push(args);
  for (const language of ["pl", "en"]) {
    settings.language = language;
    const failed = subject(), ok = subject();
    failed.name = "Alpha";
    ok.name = "Bravo";
    scene(failed, 0);
    game.actors.push(ok);
    failed.items = [ration("Rejected", 10)];
    failed.items[0].flags[F].taint = 0.25;
    failed.items[0].update = async () => null;
    ok.items = [ration("Accepted", 2)];
    for (const a of [failed, ok]) {
      a.system.locations.torso.wounds = 2;
      a.items[0].system.description = a.items[0].system.description.replace("Does not heal.", "Restores one wound.");
    }
    const msg = await defer(day);
    answer = { food: { [failed.uuid]: "supplies", [ok.uuid]: "supplies" }, rads: "skip", love: "skip" };
    await settleSkip(msg);
    assert.equal(failed.items[0].system.qty, 1);
    assert.equal(dose(failed), 0);
    assert.equal(failed.flags[F].taint, undefined);
    assert.equal(ok.items[0].system.qty, 0);
    assert.equal(dose(ok), 2);
    assert.equal(failed.system.locations.torso.wounds, 2);
    assert.equal(ok.system.locations.torso.wounds, 1);
    assert.equal(msg.flags[F].skip.state, "incomplete");
    assert.ok(msg.content.includes("Alpha") && msg.content.includes("Bravo"));
    assert.match(msg.content, language === "pl" ? /niepełne/ : /incomplete/);
    assert.doesNotMatch(msg.content, /foeSkipSettle/);
    await settleSkip(msg);
    assert.equal(dose(ok), 2);
  }

  // Zmiana flagi wiadomości musi się powieść przed pierwszym zapisem aktora.
  const refused = subject();
  scene(refused, 0);
  refused.items = [ration("Item")];
  const msg = await defer(day);
  decide(refused, "supplies");
  const save = msg.update;
  msg.update = async () => null;
  await settleSkip(msg);
  assert.equal(msg.flags[F].skip.state, "open");
  assert.equal(refused.items[0].system.qty, 1);
  // Zanik połączenia przy zapisie wyniku nie pozwala zużyć tego samego przedmiotu ponownie.
  msg.update = async function(patch) {
    if (patch[`flags.${F}.skip.state`] === "done") throw Error("synthetic connection");
    return save.call(this, patch);
  };
  await assert.rejects(settleSkip(msg), /synthetic connection/);
  assert.equal(msg.flags[F].skip.state, "busy");
  assert.match(msg.content, /in progress/);
  assert.doesNotMatch(msg.content, /foeSkipSettle/);
  refused.items[0].system.qty = 1;
  await settleSkip(msg);
  assert.equal(refused.items[0].system.qty, 1);

  // Uprawnienia znikają w czasie zapisu rezerwacji.
  const lost = subject();
  scene(lost, 0);
  lost.items = [ration("Untouched", 5)];
  const stale = await defer(day);
  decide(lost, "supplies");
  stale.update = async function(patch) {
    await save.call(this, patch);
    game.user.isGM = false;
  };
  await settleSkip(stale);
  game.user.isGM = true;
  assert.equal(lost.items[0].system.qty, 1);
  assert.equal(dose(lost), 0);
  assert.equal(stale.flags[F].skip.state, "busy");

  const missing = subject();
  scene(missing, 0);
  const oldCard = await defer(day);
  game.actors = [];
  decide(missing, "skip");
  await settleSkip(oldCard);
  assert.equal(oldCard.flags[F].skip.state, "incomplete");

  const automatic = subject();
  scene(automatic, 20, 0, true);
  automatic.update = async patch => {
    if ("system.resources.rads.value" in patch) return null;
    return automatic;
  };
  await handleSkip(0, 60);
  assert.equal(messages.at(-1).flags[F].skip.state, "incomplete");
  assert.equal(dose(automatic), 0);

  settings.survivalHunger = false;
  settings.survivalDehydration = true;
  for (const n of [1, 2]) {
    const a = subject();
    scene(a, 0);
    a.flags[F].thirst = { until: 0, base: 0, max: 0, seen: 0 };
    a.items = [{ id: "veto", name: "Synthetic", type: "gear", system: { qty: 1 },
      flags: { [F]: { capacity: 4, water: { n, name: "Water", desc: "Does not heal. Rads: 3", taint: 0.25 } } },
      update: async () => null, unsetFlag: async () => null }];
    const bottle = await defer(21600);
    decide(a, "supplies");
    await settleSkip(bottle);
    assert.equal(dose(a), 0);
    assert.equal(a.flags[F].taint, undefined);
    assert.equal(bottle.flags[F].skip.state, "incomplete");
    assert.equal(a.items[0].flags[F].water.n, n);
  }
  assert.ok(errors.length >= 5);
} finally { console.error = log; }
console.log("Niepełne rozliczenie: brak aktora, odrzucony zapis racji, manierki, dawki i karty MG, drugi aktor bez powtórzenia OK");
