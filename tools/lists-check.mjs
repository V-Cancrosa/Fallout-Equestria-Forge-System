/** Profil musi być znany przed odczytem. Test bez Foundry, sieci ani treści podręczników. */
import assert from "node:assert/strict";
import { loadEditionList, withRules123 } from "../module/edition.mjs";

let ed = "1.23";
globalThis.game = { settings: { get: (_, k) => k === "rulesEdition" ? ed : undefined } };
const calls = new Map(), pending = [];
const data = {};
const base = [{ name: "Test", desc: "A" }];
for (const key of ["spells", "recipes", "maneuvers"]) {
  data[key + ".json"] = base;
}
data["chems.json"] = [{ name: "Test", benefits: "+1 PER" }];
const name = "rules-1.23.json";
const changes = { Test: { desc: "B" } };
data[name] = { spells: changes, recipes: changes, maneuvers: changes };
let error = "http";
globalThis.fetch = async path => {
  const key = path.split("/").at(-1);
  assert.ok(Object.hasOwn(data, key));
  calls.set(key, (calls.get(key) ?? 0) + 1);
  if (key === name && error === "http") return { ok: false, status: 503 };
  if (key === name && error === "format") return { ok: true, json: () => ({}) };
  if (key === "chems.json" && error === "list") return { ok: true, json: () => ({}) };
  if (error === "delay") await new Promise(resolve => pending.push(resolve));
  return { ok: true, json: () => structuredClone(data[key]) };
};
const spells = () => loadEditionList("spells");
await assert.rejects(spells(), /503/);
error = "format";
await assert.rejects(spells(), /rules-1\.23\.json/);
error = "list";
await assert.rejects(loadEditionList("chems"), /chems\.json/);
error = "delay";
const core = spells(), same = spells(), chem = loadEditionList("chems");
assert.equal(core, same);
ed = "1.22";
error = null;
const legacy = spells();
for (const resume of pending) resume();
assert.equal((await core)[0].desc, "B");
assert.equal((await legacy)[0].desc, "A");
assert.equal((await chem)[0].benefits, "+5 PER");
assert.equal((await loadEditionList("chems"))[0].benefits, "+1 PER");
assert.equal((await withRules123("spells", base))[0].desc, "A");
ed = "1.23";
for (const key of ["spells", "recipes", "maneuvers"]) assert.equal((await loadEditionList(key))[0].desc, "B");
assert.equal(calls.get(name), 3);
assert.equal(calls.get("spells.json"), 4);
assert.equal(base[0].desc, "A");
console.log("Listy: awaria HTTP, zły format, ponowienie, równoległy odczyt i powrót do profilu OK");
