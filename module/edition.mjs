/**
 * Zasady zależne od edycji podręcznika (1.22 Legacy / 1.23 Core) — czyste funkcje, bez Foundry (testowalne w Node).
 *
 * Najważniejsza zmiana 1.23 (Core I, s. 13–18, 68, 150, 444): tymczasowe zmiany atrybutów (chemia, jedzenie, alkohol,
 * ubrania, pancerze, perki, wady, zaklęcia, choroby) to już nie punkty atrybutu, tylko premie do rzutu w skali d100.
 * Dane systemu zostają w punktach z 1.22 (efekt „tempAttr”), a w 1.23 przeliczamy je w locie: punkt × 5
 * (porównanie tabel 1.22 → 1.23 — Mint-als +5 → +25, ubrania +1 → +5, alkohol −1 → −5), z kilkoma wyjątkami ×10.
 *   - premia działa na rzuty atrybutu i — tak samo — na rzuty zależnych umiejętności (s. 13),
 *   - nie zmienia wartości atrybutu: nie spełnia wymagań perków, nie podnosi progu ×10 (s. 13, 68),
 *   - premie tego samego rodzaju się nie sumują: liczy się największa premia i największa kara, wynik to ich różnica (s. 68),
 *   - wartości pochodne: SATS ±5 na 5 pkt, ruch ±5 ft na 10, skradanie ±5 ft na 20, lot i kopanie ±5 ft na 5 (s. 15–17),
 *     próg zmasakrowania ±1 rana na 5, okaleczenia ±1 na 10 (s. 15), udźwig ± wartość premii (s. 150),
 *     pula strain — jak rany: ±1 na 5 (s. 68 wymienia pulę strain, bez liczby — nasze odczytanie),
 *     inicjatywa: kary zmniejszają wartość AGI ¼ o 1 za punkt, premie jej nie podnoszą (s. 444).
 */
import { edition } from "./almanac.mjs";

export const is123 = () => edition() === "1.23";

/** Ile punktów premii do rzutu daje punkt tymczasowej zmiany atrybutu w 1.23. */
export const TEMP_MULT = 5;

/** Źródła, które w 1.23 dostały inną wartość niż ×5 (porównanie podręczników, rozdz. 3). */
export const TEMP_MULT_EXCEPTIONS = [
  { re: /^Dressed for Success/i, mult: 10 },   // s. 135: +1 → +10 CHA
  { re: /^Rad Sight/i, mult: 10 }               // s. 148: +1 → +10 PER
];

/** Mnożnik dla źródła efektu (nazwa przedmiotu, perka…). */
export function tempMult(source = "") {
  const hit = TEMP_MULT_EXCEPTIONS.find(x => x.re.test(String(source)));
  return hit ? hit.mult : TEMP_MULT;
}

/** Premia do rzutu (1.23) z efektu „tempAttr” w punktach. */
export const tempBonus = e => Math.round((Number(e?.value) || 0) * tempMult(e?.source));

/**
 * Wypadkowa tymczasowych premii do jednego atrybutu (s. 68): największa premia minus największa kara.
 * values — premie w skali rzutu (już ×5). Zwraca { net, bonus, penalty }.
 */
export function netTemp(values = []) {
  const pos = values.filter(v => v > 0), neg = values.filter(v => v < 0);
  const bonus = pos.length ? Math.max(...pos) : 0;
  const penalty = neg.length ? Math.min(...neg) : 0;
  return { net: bonus + penalty, bonus, penalty };
}

/** Przy ujemnych premiach liczymy „za każde pełne N punktów” w stronę zera (−9 przy kroku 10 to jeszcze 0). */
const per = (b, step, gain) => Math.trunc((Number(b) || 0) / step) * gain || 0;

/** Wartości pochodne z premii do atrybutu (1.23). b — premia w skali rzutu. */
export const DERIVED_123 = {
  sats: b => per(b, 5, 5),          // AGI: pula SATS
  speed: b => per(b, 10, 5),        // AGI: ruch po ziemi
  sneak: b => per(b, 20, 5),        // AGI: skradanie
  fly: b => per(b, 5, 5),           // AGI: lot i kopanie
  maim: b => per(b, 5, 1),          // END: rany do zmasakrowania lokacji (i śmierci w głowie/tułowiu)
  cripple: b => per(b, 10, 1),      // END: rany do okaleczenia
  carry: b => Math.trunc(Number(b) || 0),   // STR: udźwig rośnie o wartość premii
  strain: b => per(b, 5, 1),        // END i INT: pula strain (odczytanie)
  initiative: b => Math.min(0, Math.trunc(Number(b) || 0))   // AGI ¼: tylko kary, −1 za punkt
};

const ATTR_WORD = "STR|PER|END|CHA|INT|AGI|Luck|LUCK|LCK";
const ATTR_RE = new RegExp(`([+\\-−–])\\s?(\\d+)(\\s?)(${ATTR_WORD})\\b`, "g");

/**
 * Tekst opisu w 1.23: „+1 PER”, „-2AGI”, „- 4 INT” → „+5 PER”, „-10 AGI”, „-20 INT”. Tylko dla opisów rzeczy, które dają
 * tymczasowe zmiany (katalog, chemia) — stałe zmiany atrybutów z cech i wad zostają w punktach.
 * Zdania „Penalties increase by 1 after each use” też przechodzą na ×5.
 */
export function scaleAttrText(text, mult = TEMP_MULT) {
  if (!text) return text;
  return String(text)
    .replace(ATTR_RE, (m, sign, n, sp, attr) => `${sign}${Number(n) * mult} ${attr}`)
    .replace(/(Penalties increase by )(\d+)/gi, (m, a, n) => `${a}${Number(n) * mult}`)
    .replace(/(kary rosną o )(\d+)/gi, (m, a, n) => `${a}${Number(n) * mult}`);
}

/** 1.23: premia z tymczasowych zmian atrybutu do rzutów liczonych wprost z progu atrybutu (bez okna rzutu). */
export const tempMod = (actor, attr) => (is123() ? Number(actor?.system?.attributes?.[attr]?.tempBonus) || 0 : 0);

/**
 * Katalog z podręcznika (data/*.json, wartości z 1.22) poprawiony na 1.23 — tylko to, co gracz widzi i dostaje:
 * opisy tymczasowych zmian atrybutów ×5 (efekty zostają w punktach i przeliczają się w locie), talizman leczący 60 ładunków.
 */
export function patchCatalog123(cat) {
  const notes = e => ({ ...e, notes: scaleAttrText(e.notes), ...(e.notes_pl ? { notes_pl: scaleAttrText(e.notes_pl) } : {}) });
  const gear = (cat.gear ?? []).map(e => {
    const x = notes(e);
    if (x.heal === "talisman" && Number(x.charges) === 50) {
      x.charges = 60;
      x.notes = String(x.notes ?? "").replace(/\b50 charges/i, "60 charges");
      if (x.notes_pl) x.notes_pl = String(x.notes_pl).replace(/\b50 ładunków/i, "60 ładunków");   // pl-ok: opis z katalogu
    }
    return x;
  });
  return { ...cat, weapons: (cat.weapons ?? []).map(notes), armor: (cat.armor ?? []).map(notes), gear };
}

/**
 * Zaklęcia, receptury i manewry w 1.23: opisy wpisów zmienionych w podręczniku (data/rules-1.23.json — tekst z Core I,
 * np. Talisman Creator, Imbue Attribute, Earburst, Snow Drift, Teleportation IV, Dust in the Eyes).
 * lists — { spells, recipes, maneuvers }, over — zawartość rules-1.23.json.
 */
export function patchLists123(lists, over = {}) {
  const out = { ...lists };
  for (const key of ["spells", "recipes", "maneuvers"]) {
    const o = over[key] ?? {};
    out[key] = (lists[key] ?? []).map(e => (o[e.name]?.desc ? { ...e, desc: o[e.name].desc } : e));
  }
  return out;
}

/** Chemia (data/chems.json) w 1.23: opisy działania i odstawienia ×5. */
export const patchChems123 = list => (list ?? []).map(c => ({ ...c, benefits: scaleAttrText(c.benefits), withdrawal: scaleAttrText(c.withdrawal) }));

/**
 * Osioł (1.23, s. 37): przy rzutach na CHA albo INT — sam atrybut albo jego umiejętności, także odporność, uzależnienie
 * i siła woli — rzuca dwa razy i bierze lepszy wynik. Zwraca liczbę kości d100 (1 albo 2).
 */
export function donkeyDice({ race = "", attr = "" } = {}, on = is123()) {
  if (!on || !/donkey|osioł|osł/i.test(String(race))) return 1;
  return ["cha", "int"].includes(attr) ? 2 : 1;
}

/** Kucyk ziemski (1.23, s. 24): czy rasa to kucyk ziemski. */
export const isEarthPony = race => /earth|ziemsk/i.test(String(race ?? ""));

let rules123 = null;
/** Lista z data/ (spells | recipes | maneuvers) z opisami z 1.23, gdy świat gra w 1.23 (rules-1.23.json, wczytywany raz). */
export async function withRules123(key, list) {
  if (!is123()) return list;
  rules123 ??= globalThis.fetch(`systems/${globalThis.game?.system?.id ?? "foe-rpg"}/data/rules-1.23.json`)
    .then(r => (r.ok ? r.json() : {})).catch(() => ({}));
  return patchLists123({ [key]: list }, await rules123)[key];
}
