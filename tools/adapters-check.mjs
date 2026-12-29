/** Bez Foundry i sieci. Opcjonalnie podaj katalogi źródłowe Threshold i Weather Forging, w tej kolejności. */
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { settings } from "./src/character-fixture.mjs";

const { doorAction, isControllable, resolvePick } = await import("../module/doors.mjs");
const { barrierWalls, hitBarriers, registerCoverHooks, selectedBarriers } = await import("../module/cover.mjs");
const { currentWeather, setWeather, wfSceneWeather } = await import("../module/weather.mjs");
const { FOE_WEATHER_KEYS, wfFromFoe, wfExtKey } = await import("../module/weather-wf.mjs");
const F = "foe-rpg";
const T = "threshold", W = "weather-forging";
game.user = { isGM: true, id: "gm" };
game.modules = new Map();
game.settings.set = async (ns, key, value) => { settings[key] = value; };
globalThis.canvas = { scene: {}, walls: {} };
foundry.utils.escapeHTML = String;
const hooks = {};
Hooks.on = (key, fn) => { hooks[key] = fn; };
Hooks.call = (key, ctx) => hooks[key]?.(ctx);
registerCoverHooks();
ChatMessage.create = async data => data.content;
async function warning(fn) {
  const saved = console.warn, logs = [];
  console.warn = (...args) => logs.push(args);
  try { await fn(); } finally { console.warn = saved; }
  assert.equal(logs.length, 1);
}

async function doors() {
  game.modules.delete(T);
  const wall = { documentName: "Wall", uuid: "Wall.test", door: 1, ds: 0, update(d) { Object.assign(this, d); } };
  const b = { enabled: true, state: "closed", material: { id: "wood", durability: 30 }, integrity: { current: null },
    interaction: { door: "normal", destructible: true } };
  wall.flags = { threshold: { barrier: b } };
  canvas.walls.controlled = [{ document: wall }];
  canvas.scene.walls = [wall];
  globalThis.fromUuid = async uuid => uuid === wall.uuid ? wall : { name: "Test", items: [] };
  const pick = () => resolvePick({ flags: { [F]: { test: { lock: { wall: wall.uuid }, actorUuid: "Actor.test", result: "crit-success" } } } });
  assert.equal(await doorAction(wall, "ajar"), true);
  assert.equal(wall.ds, 1);
  assert.deepEqual(barrierWalls(canvas.scene), []);
  assert.deepEqual(selectedBarriers(), []);
  assert.equal(isControllable({ ...wall, door: 0 }), false);
  game.modules.set(T, { active: false, api: { barriers: {} } });
  await doorAction(wall, "lock");
  assert.equal(wall.ds, 2);
  await pick();
  assert.equal(wall.ds, 0);
  const api = { barriers: {} };
  game.modules.set(T, { active: true, api });
  assert.equal(isControllable(wall), false);
  assert.equal(await doorAction(wall, "open"), false);
  assert.equal(wall.ds, 0);
  wall.ds = 2;
  b.state = "locked";
  assert.match(await pick(), /NO CONNECTION/);
  assert.equal(wall.ds, 2);
  assert.equal(await hitBarriers([wall.uuid], 9, "test"), null);
  const ops = [];
  api.barriers.setState = (_, state) => { b.state = state; ops.push(state); };
  assert.equal(await doorAction(wall, "ajar"), false);
  assert.match(await pick(), /The lock gives way/);
  api.barriers.setAjar = () => { b.state = "ajar"; ops.push("ajar"); };
  for (const cmd of ["ajar", "ajar", "open", "open"]) assert.equal(await doorAction(wall, cmd), true);
  assert.deepEqual(ops, ["closed", "ajar", "open"]);
  api.barriers.setState = () => { throw new Error("test"); };
  await warning(async () => assert.equal(await doorAction(wall, "close"), false));
  let hits = 0;
  api.barriers.damage = () => { hits++; return b; };
  assert.equal(selectedBarriers().length, 1);
  assert.match(await hitBarriers([wall.uuid, wall.uuid], 4, "test"), /30\/30/);
  assert.equal(hits, 1);
  b.enabled = false;
  assert.equal(await hitBarriers([wall.uuid], 8, "test"), null);
  assert.equal(hits, 1);
  assert.deepEqual(selectedBarriers(), []);
  assert.deepEqual(barrierWalls(canvas.scene), []);
  game.modules.delete(T);
}

async function weather() {
  game.modules.delete(W);
  const scene = { getFlag: () => true };
  canvas.scene = scene;
  settings.weather = "snow";
  settings.weatherForging = true;
  assert.equal(currentWeather().key, "snow");
  const api = { getWeather: () => ({ fog: 0.9 }), getTarget: () => { throw new Error("test"); }, setWeather: () => assert.fail() };
  game.modules.set(W, { active: true, api });
  assert.equal(wfSceneWeather(), null);
  await warning(() => setWeather("rain"));
  assert.equal(currentWeather().key, "rain");
  let target, calls = 0;
  api.getTarget = () => target;
  api.setWeather = (s, data) => { assert.equal(s, scene); target = data; calls++; };
  assert.equal(currentWeather().key, "fog");
  assert.equal(wfSceneWeather({}), null);
  assert.equal(wfSceneWeather({ weather: "rainStorm" }), "fog");
  for (const key of FOE_WEATHER_KEYS) {
    await setWeather(key);
    await setWeather(key);
    assert.equal(wfSceneWeather(), key);
  }
  assert.equal(calls, FOE_WEATHER_KEYS.length);
  target.temperature += 2;
  assert.equal(wfSceneWeather(), "fog");
  game.user.isGM = false;
  await setWeather("snow");
  assert.equal(settings.weather, FOE_WEATHER_KEYS.at(-1));
  game.user.isGM = true;
  settings.weatherForging = false;
  await setWeather("drizzle");
  assert.equal(currentWeather().key, "drizzle");
  assert.equal(calls, FOE_WEATHER_KEYS.length);
  game.modules.delete(W);
}

for (const rulesEdition of ["1.22", "1.23"]) for (const waLooks of [false, true]) for (const waRules of [false, true]) {
  Object.assign(settings, { rulesEdition, waLooks, waRules });
  await doors();
  await weather();
}
console.log("Adaptery: drzwi, zamek, osłony i 16 ustawień pogody w 8 konfiguracjach OK");

const local = (dir, file) => import(pathToFileURL(resolve(dir, file)).href);
async function threshold(dir) {
  const { installFoundryMock, MockWall, readJSON } = await local(dir, "tests/foundry-mock.js");
  installFoundryMock();
  globalThis.CONST = {};
  foundry.utils.escapeHTML = String;
  const { ProfileRegistry } = await local(dir, "scripts/profiles/profile-registry.js");
  const { BarrierManager } = await local(dir, "scripts/core/barrier-manager.js");
  const { FoundryV14Adapter } = await local(dir, "scripts/adapters/foundry-v14.js");
  const { PropertyEngine } = await local(dir, "scripts/properties/property-engine.js");
  const profiles = new ProfileRegistry();
  profiles.registerMany(readJSON("../profiles/barriers.json"), readJSON("../profiles/materials.json"));
  const barriers = new BarrierManager({ profiles, adapter: new FoundryV14Adapter() });
  game.modules = new Map([[T, { active: true, api: { barriers, properties: PropertyEngine } }]]);
  const wall = new MockWall();
  Object.defineProperty(wall, "flags", { get: () => wall._source.flags });
  Object.assign(wall, { documentName: "Wall", uuid: "Wall.integration" });
  globalThis.fromUuid = async () => wall;
  await barriers.attach(wall, "door");
  for (const [cmd, state] of [["open", "open"], ["ajar", "ajar"], ["lock", "locked"], ["unlock", "closed"]]) {
    assert.equal(await doorAction(wall, cmd), true);
    assert.equal(barriers.get(wall).state, state);
    assert.deepEqual(barrierWalls({ walls: [wall] })[0].channels, PropertyEngine.effectiveChannels(barriers.get(wall)));
  }
  const current = () => PropertyEngine.integrity(barriers.get(wall)).current;
  const start = current();
  await hitBarriers([wall.uuid], 9, "test");
  assert.equal(current(), start - 3);
  await hitBarriers([wall.uuid], 3, "test", { through: true });
  assert.equal(current(), start - 6);
  console.log("Threshold: zmiany stanu, kanały i obrażenia przez BarrierManager OK");
}
async function weatherForging(dir) {
  const { WeatherController: wf } = await local(dir, "scripts/state/weather-controller.mjs");
  const store = new Map();
  const scene = { getFlag: (ns, k) => store.get(ns + k), setFlag: (ns, k, v) => store.set(ns + k, v) };
  canvas.scene = scene;
  game.settings = { get: (ns, k) => settings[k], set: async (ns, k, v) => { settings[k] = v; } };
  settings.weatherForging = true;
  game.modules.set(W, { active: true, api: {
    getWeather: s => wf.getCurrent(s), getTarget: s => wf.getTarget(s), setWeather: (s, v) => wf.setWeather(s, v)
  } });
  for (const key of FOE_WEATHER_KEYS) {
    await setWeather(key);
    assert.equal(wfSceneWeather(), key);
    assert.equal(wfExtKey(wf.getTarget(scene)), wfExtKey(wfFromFoe(key)));
  }
  console.log("Weather Forging: 16 ustawień przez WeatherController OK");
}
if (process.argv[2]) await threshold(process.argv[2]);
if (process.argv[3]) await weatherForging(process.argv[3]);
