/**
 * Zasady zależne od edycji podręcznika (Legacy 1.22 / Core 1.23).
 *
 * Każda edycja ma własny moduł z tym samym zestawem pól: editions/legacy-122.mjs i editions/core-123.mjs.
 * Kod systemu pyta o zasady aktywnej edycji przez rules() — nie rozgałęzia się na „czy 1.23”. Edycja jest zapisana
 * w świecie na stałe (protocol.mjs); zmienia ją tylko MG, świadomie, w oknie Protokołu zasad.
 * Plik bez importów Foundry — testy (tools/edition-check.mjs) wczytują go w Node.
 */
import { edition } from "./almanac.mjs";
import { LEGACY_122 } from "./editions/legacy-122.mjs";
import { CORE_123, donkeyDice123 } from "./editions/core-123.mjs";

export { LEGACY_122 } from "./editions/legacy-122.mjs";
export {
  CORE_123, TEMP_MULT, TEMP_MULT_EXCEPTIONS, tempMult, tempBonus, netTemp, DERIVED_123, scaleAttrText,
  patchCatalog123, patchLists123, patchChems123
} from "./editions/core-123.mjs";

/** Profile edycji według id. */
export const EDITION_RULES = Object.freeze({ "1.22": LEGACY_122, "1.23": CORE_123 });

/** Zasady edycji tego świata (profil z editions/). */
export const rules = () => EDITION_RULES[edition()] ?? LEGACY_122;

export const is123 = () => rules().id === "1.23";

/** Tekst zależny od edycji: byEdition({ "1.22": a, "1.23": b }). */
export const byEdition = variants => variants[rules().id] ?? variants["1.22"];

/** 1.23: premia z tymczasowych zmian atrybutu do rzutów liczonych wprost z progu atrybutu (bez okna rzutu). */
export const tempMod = (actor, attr) => (rules().tempMode === "roll" ? Number(actor?.system?.attributes?.[attr]?.tempBonus) || 0 : 0);

/** Liczba kości d100 przy rzucie (osioł w 1.23). on — wymuszenie edycji (testy). */
export function donkeyDice(ctx = {}, on = is123()) {
  return on ? donkeyDice123(ctx) : 1;
}

/** Kucyk ziemski (1.23, s. 24): czy rasa to kucyk ziemski. */
export const isEarthPony = race => /earth|ziemsk/i.test(String(race ?? ""));

const listCache = {};
/** Lista z data/ (spells | recipes | maneuvers) z opisami edycji świata (plik rulesFile profilu, wczytywany raz). */
export async function withRules123(key, list) {
  const R = rules();
  if (!R.rulesFile) return list;
  listCache[R.rulesFile] ??= globalThis.fetch(`systems/${globalThis.game?.system?.id ?? "foe-rpg"}/data/${R.rulesFile}`)
    .then(r => (r.ok ? r.json() : {})).catch(() => ({}));
  return R.patchLists({ [key]: list }, await listCache[R.rulesFile])[key];
}
