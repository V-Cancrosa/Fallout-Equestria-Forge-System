/** Działa po init systemu w tools/boot-check.mjs. Bez zapisów w świecie i żądań sieciowych. */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { ALMANAC, ALMANAC_RULES, ALMANAC_VISUALS, almanacKeyOn, foeSetting, gatedValue } from "../../module/almanac.mjs";
import { rules } from "../../module/edition.mjs";
import { loadSpells } from "../../module/magic.mjs";
import { loadManeuvers } from "../../module/flight.mjs";
import { loadChems } from "../../module/chems.mjs";
import { loadRecipes } from "../../module/zebra.mjs";
import { isDeepStrictEqual } from "node:util";
import { loadCatalog, tabOk } from "../../module/catalog.mjs";
import { minigameOn, bootAnimOn, canStall } from "../../module/terminal.mjs";
import { needsPipbuck } from "../../module/skin-apply.mjs";
import { untrainedAgiPenalty } from "../../module/saddle.mjs";
import { diceMode } from "../../module/dice3d.mjs";
import { setting } from "../../module/fx.mjs";

const visuals = {
  uiLook: "wasteland", uiWelcome: true, uiSounds: true, efsColors: true, crtEffect: true,
  sheetEffects: true, fxCombat: true, fxStatuses: true, satsTargeting: true, tokenizerFrames: true,
  tokenizerAuto: true, terminalBootAnim: true, dice3dColors: "all"
};
const extras = {
  pipbuckGadgets: true, overloadRule: "tiers", tkThrowRule: "single", tkHeavyThrow: true,
  powerArmorUntrainedAgi: 2, terminalMinigame: true, pinkCorrode: true, pinkFuse: true,
  pinkVariable: true, pinkResist: true, pinkScream: true, pinkAlicorns: true
};

export async function checkAlmanac({ settings, values, readSetting }) {
  assert.equal(game.settings.get, readSetting, "System nie zastępuje get() Foundry");
  assert.deepEqual(Object.keys(ALMANAC_VISUALS).sort(), Object.keys(visuals).sort());
  assert.deepEqual(Object.keys(ALMANAC_RULES).sort(), Object.keys(extras).sort());
  assert.equal(Object.keys(ALMANAC).length, 25);
  for (const [k, value] of Object.entries({ ...visuals, ...extras })) {
    assert.ok(settings.has(k), k);
    assert.notEqual(ALMANAC[k], value, k);
    values.set(k, value);
  }
  for (const k of ["constructor", "toString", "language", "pinkCloud"]) {
    assert.equal(gatedValue(k, 7, false), 7);
    assert.equal(almanacKeyOn(k), true);
  }
  // Zapobiegaj ponownemu wprowadzeniu bezpośrednich odczytów znanych opcji.
  const dir = new URL("../../module/", import.meta.url);
  const direct = new RegExp(String.raw`settings\??\.get(?:\?\.)?\(\s*[^,\n]+,\s*["'](${Object.keys(ALMANAC).join("|")})["']`);
  for (const name of readdirSync(dir).filter(n => n.endsWith(".mjs"))) {
    assert.doesNotMatch(readFileSync(new URL(name, dir), "utf8"), direct, name);
  }

  const originalFetch = globalThis.fetch;
  const count = new Map();
  const data = key => JSON.parse(readFileSync(new URL("../../data/" + key + ".json", import.meta.url), "utf8"));
  const over = data("rules-1.23");
  let fail = true;
  globalThis.fetch = async path => {
    assert.match(path, /^systems\/foe-rpg\/data\/[\w.-]+\.json$/);
    const name = path.split("/").at(-1);
    count.set(name, (count.get(name) ?? 0) + 1);
    if (fail && name === "rules-1.23.json") return { ok: false, status: 503 };
    const file = new URL("../../data/" + name, import.meta.url);
    return { ok: true, json: async () => JSON.parse(readFileSync(file, "utf8")) };
  };
  game.modules.set("dice-so-nice", { active: true });
  const actor = { type: "character", system: {}, items: [] };
  try {
    values.set("rulesEdition", "1.23").set("waRules", false);
    await assert.rejects(loadCatalog(), /503/);
    assert.equal(count.has("vehicles.json"), false);
    fail = false;
    for (const ed of ["1.22", "1.23"]) for (const looks of [false, true]) for (const house of [false, true]) {
      values.set("rulesEdition", ed).set("waLooks", looks).set("waRules", house);
      assert.equal(rules().id, ed);
      for (const [key, raw] of Object.entries({ ...visuals, ...extras })) {
        const on = Object.hasOwn(visuals, key) ? looks : house;
        const off = ({ uiLook: "foundry", dice3dColors: "none", overloadRule: "book", tkThrowRule: "book", powerArmorUntrainedAgi: 0 })[key] ?? false;
        assert.equal(foeSetting(key), on ? raw : off, key);
        assert.equal(game.settings.get("foe-rpg", key), raw, key);
      }
      assert.equal(minigameOn(), house);
      assert.equal(canStall({ grade: "scrap", kickable: true }), house);
      assert.equal(canStall({ grade: "standard", kickable: true }), false);
      assert.equal(bootAnimOn(), looks);
      assert.equal(setting("fxStatuses"), looks);
      assert.equal(diceMode(), looks ? "all" : "none");
      assert.equal(untrainedAgiPenalty(), house ? 2 : 0);
      assert.equal(needsPipbuck(actor), house);
      assert.equal(tabOk({ wa: true }, actor), house);
      assert.equal(tabOk({ gmActor: true }, actor), true);
      game.user.isGM = false;
      assert.equal(tabOk({ gmActor: true }, actor), false);
      game.user.isGM = true;
      const cat = await loadCatalog();
      for (const [key, load] of [["spells", loadSpells], ["recipes", loadRecipes], ["maneuvers", loadManeuvers]]) {
        const list = await load();
        assert.equal(list, cat[key]);
        const original = data(key);
        assert.ok(isDeepStrictEqual(list, rules().patchLists({ [key]: original }, over)[key]), key);
        assert.equal(isDeepStrictEqual(list, original), ed === "1.22");
      }
      assert.ok(isDeepStrictEqual(await loadChems(), rules().patchChems(data("chems"))));
      assert.equal(cat.vehicles.length > 0, house);
      assert.equal(cat.bestiary.some(e => e.hr), house);
      assert.equal(cat.gear.find(e => e.heal === "talisman").charges, ed === "1.22" ? 50 : 60);
    }
    values.set("rulesEdition", "1.22").set("waRules", false);
    assert.equal((await loadCatalog()).gear.find(e => e.heal === "talisman").charges, 50);
    assert.ok(isDeepStrictEqual(await loadChems(), data("chems")));
    assert.ok(isDeepStrictEqual(await loadSpells(), data("spells")));
    assert.equal(count.get("rules-1.23.json"), 2);
    assert.equal(count.get("vehicles.json"), 1);
    values.set("waRules", "true").set("waLooks", 1);
    assert.equal(minigameOn(), false);
    assert.equal(bootAnimOn(), false);
    console.log("Almanach: 25 opcji × 8 konfiguracji, katalog, terminal, MG/gracz OK");
  } finally {
    globalThis.fetch = originalFetch;
    game.modules.delete("dice-so-nice");
    values.clear();
  }
}
