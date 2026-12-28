/**
 * Edycja Legacy 1.22 — zasady, które różnią ją od 1.23. Czyste wartości i funkcje, bez Foundry (testy w Node).
 * Ten sam zestaw pól co CORE_123 (core-123.mjs); kod systemu pyta o nie przez rules() z edition.mjs.
 *
 * W 1.22 (s. 16–17, 126–127) tymczasowe zmiany atrybutów to punkty: liczą się do wartości atrybutu (próg ×10
 * i wartości pochodne), umiejętności dostają ±5 za punkt (bez zmiany rangi), a premie się sumują.
 * Dane systemu są zapisane właśnie w tej skali, więc tu nic się nie przelicza.
 */

const zero = () => 0;

/** Profil edycji 1.22 — te same pola co CORE_123. */
export const LEGACY_122 = Object.freeze({
  id: "1.22",
  /** Tymczasowe zmiany atrybutów: „points” — dodają się do wartości atrybutu. */
  tempMode: "points",
  tempScale: e => Number(e?.value) || 0,
  /** Suma zmian w punktach (s. 17). list — [{ v, source }] w punktach. */
  attrTemp(list) {
    return { temp: list.reduce((sum, x) => sum + (Number(x.v) || 0), 0), tempBonus: 0, bonus: 0, penalty: 0, stackNote: false };
  },
  /** Sytuacyjna zmiana w punktach: rzut atrybutu ×10, umiejętności ±5 za punkt. */
  situationalTemp: (e, { onAttr, onSkill }) => {
    const v = Number(e?.value) || 0;
    return onAttr ? 10 * v : onSkill ? 5 * v : 0;
  },
  /** W 1.22 zmiany tymczasowe się sumują. */
  tempExclusive: () => false,
  situationalFix: () => 0,
  /** Wartości pochodne liczą się z wartości atrybutu (z punktami tymczasowymi) — premii do rzutu nie ma. */
  derived: { sats: zero, speed: zero, sneak: zero, fly: zero, maim: zero, cripple: zero, carry: zero, strain: zero, initiative: zero },
  /** Skradanie: połowa ruchu, w dół do 5 ft (s. 17). */
  sneakSpeed: speed => Math.floor(speed / 2 / 5) * 5,
  /** ≤ 1 sprawna noga: bez pomocy nie chodzi (s. 16). */
  leglessDrag: false,
  /** Kucyk ziemski (s. 24): +1 punkt umiejętności na poziom. */
  earthPony: { skillPointPerLevel: 1, levelRoll: false, chooseBoost: false },
  rollDice: () => 1,
  /** Pancerz nazwany (s. 207): +1 punkt atrybutu, +5 do umiejętności. */
  namedArmor: { attrPerPoint: 1, skillRoll: 5 },
  patchCatalog: cat => cat,
  patchChems: list => list,
  patchLists: lists => lists,
  rulesFile: null
});
