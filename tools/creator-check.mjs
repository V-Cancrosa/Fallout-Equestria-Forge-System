/** MIG-03/06. Dane testowe, aktualne ograniczenia kreatora i zapis na kartę. */
import assert from "node:assert/strict";
import { settings } from "./src/character-fixture.mjs";

const { actorLimitCtx, grantStatus } = await import("../module/grant-feature.mjs");
const { buildPcUpdate, computePc, defaultPcState, featureItem, resolveFeature, choiceState } = await import("../module/creator-logic.mjs");
const { HINDRANCES, LANGUAGES, RACES, TRAITS } = await import("../module/creation-data.mjs");
const { t } = await import("../module/i18n.mjs");

const F = "foe-rpg";
const source = (items, key) => items.find(i => i.flags[F].source === key);
const old = (race, flag) => ({ system: { race }, items: [], getFlag: () => flag });
const barrier = { kind: "hindrance", key: "languageBarrier" };
const feature = (state, key) => source(buildPcUpdate(state, computePc(state)).items, key);
const pc = () => ({ ...defaultPcState("Test"), race: "bat", raceAttrs: ["per"], raceSkills: ["0:energy", "0:survival"] });

function checkCreator() {
  for (const [race, key] of [["Bat Pony", "bat"], ["Nietoperz", "bat"], ["Podmieniec", "changeling"], ["Test", ""]]) {
    assert.equal(actorLimitCtx(old(race)).raceKey, key);
    assert.deepEqual(grantStatus(old(race), barrier).warn, []);
  }
  assert.equal(actorLimitCtx(old("Bat Pony", "null")).raceKey, "bat");
  assert.equal(actorLimitCtx(old("Bat Pony", "{")).raceKey, "bat");
  assert.ok(grantStatus(old("Bat Pony", JSON.stringify({ race: "unicorn" })), barrier).warn.length);
  assert.equal(actorLimitCtx(old("Test", JSON.stringify({ race: "constructor" }))).raceKey, "");
  const normal = pc();
  const note = t("Languages: Equestrian, {list}.", { list: LANGUAGES.thestran.label });
  assert.ok(feature(normal, "other:race").system.description.includes(note));

  const st = { ...pc(), hindrances: ["languageBarrier"], choices: { "h:languageBarrier": { lang: "canine" } } };
  const initial = structuredClone(st);
  const r = computePc(st);
  assert.deepEqual(r.errors, []);
  const out = buildPcUpdate(st, r);
  assert.ok(!source(out.items, "other:race").system.description.includes(note));
  assert.ok(source(out.items, "hindrance:languageBarrier").name.includes(LANGUAGES.canine.label));
  const saved = JSON.parse(out.update["flags.foe-rpg.creation"]);
  assert.deepEqual(saved.choices, st.choices);
  const restored = buildPcUpdate(saved, computePc(saved), { caps: 37, karma: 3 });
  assert.deepEqual(restored.items, out.items);
  assert.equal(restored.update["system.caps"], 37);
  assert.ok(!("system.level" in restored.update));
  assert.deepEqual(st, initial);

  const grant = featureItem(resolveFeature("hindrance", "languageBarrier", HINDRANCES.languageBarrier, { lang: "canine" }), { gm: true });
  assert.deepEqual(grant.flags[F], { gmGrant: true, source: "hindrance:languageBarrier", choices: { lang: "canine" } });
  assert.equal(grantStatus({ ...old("Bat Pony"), items: [grant] }, barrier).has, true);
  const gm = { ...st, gmGranted: ["h:languageBarrier"] };
  assert.equal(feature(gm, "hindrance:languageBarrier"), undefined);
  assert.ok(!feature(gm, "other:race").system.description.includes(note));
  assert.equal(computePc(gm).hindPts, computePc(normal).hindPts);
  assert.ok(choiceState(HINDRANCES.languageBarrier, { lang: "unknown" }).missing.length);
  assert.ok(choiceState(TRAITS.linguist, { langs: ["canine", "canine"] }).missing.length);

  const langs = ["buffalo", "changeling"];
  const both = { ...st, traits: { linguist: 1 }, choices: { ...st.choices, "t:linguist": { langs } } };
  const trait = feature(both, "trait:linguist");
  assert.ok(trait.system.description.includes(langs.map(k => LANGUAGES[k].label).join(", ")));
  assert.doesNotMatch(trait.system.description, /Everyone speaks Equestrian|Equestriański zna każdy/);
  for (const race of Object.values(RACES)) for (const key of race.languages ?? []) assert.ok(Object.hasOwn(LANGUAGES, key), key);
  for (const option of TRAITS.linguist.choices[0].options) assert.equal(option.label, LANGUAGES[option.v].label);
}

for (const rulesEdition of ["1.22", "1.23"]) for (const waLooks of [false, true]) for (const waRules of [false, true]) {
  Object.assign(settings, { rulesEdition, waLooks, waRules });
  for (const lang of ["en", "pl"]) {
    game.i18n.lang = lang;
    checkCreator();
  }
}
console.log("Kreator: stare nazwy ras, wybory języków, karta, zapis i nadania MG, 8 konfiguracji × EN/PL OK");
