// Syntetyczny aktor z prawdziwym schematem i prepareDerivedData. Tylko do testów w osobnym procesie Node.
const deep = () => new Proxy(function () {}, {
  get: (o, p) => p === "prototype" ? o.prototype : p === Symbol.toPrimitive ? () => "" : p === Symbol.iterator ? function* () {} : p === "then" ? undefined : (o[p] ??= deep()),
  apply: () => deep(), construct: () => deep()
});
class Field { constructor(a) { this.a = a; } init() { return this.a?.initial; } }
const kind = d => class extends Field { init() { return this.a?.initial ?? (typeof d === "function" ? d() : d); } };
class SchemaField extends Field { init() { return Object.fromEntries(Object.entries(this.a).map(([k, f]) => [k, f.init?.()])); } }
const Str = kind("");
const g = globalThis;
g.foundry = deep();
g.foundry.data = { fields: { NumberField: kind(0), StringField: Str, HTMLField: Str, FilePathField: Str, ColorField: Str, BooleanField: kind(false),
  ArrayField: kind(() => []), SetField: kind(() => []), ObjectField: kind(() => ({})), SchemaField } };
g.foundry.abstract = { TypeDataModel: class {} };
export const settings = { rulesEdition: "1.23", waLooks: false, waRules: false };
g.game = { settings: { get: (ns, k) => settings[k] }, time: { worldTime: 0 }, i18n: { lang: "en", localize: k => k }, user: {}, system: { id: "foe-rpg" } };
g.Hooks = { on() {}, once() {} };
for (const k of ["CONFIG", "CONST", "ui", "document", "Combat", "Actor", "Item", "Dialog", "ChatMessage", "Roll", "canvas", "window", "Handlebars", "PIXI"]) g[k] = deep();

const { CharacterData } = await import("../../module/data.mjs");
export function make({ race = "Unicorn", level = 5, rads = 0, items = [], flags = {} } = {}, ed = "1.23") {
  settings.rulesEdition = ed;
  const system = Object.assign(Object.create(CharacterData.prototype), new SchemaField(CharacterData.defineSchema()).init());
  Object.assign(system, { race, level });
  system.resources.rads.value = rads;
  const actor = { type: "character", system, flags: { "foe-rpg": flags }, items: items.map((i, n) => ({ id: `i${n}`, ...i })) };
  system.parent = actor;
  system.prepareDerivedData();
  return actor;
}
