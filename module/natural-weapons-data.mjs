/**
 * Naturalna broń ras (kopyta, róg, pazury) — czysta logika bez Foundry.
 *
 * Statystyki są w katalogu (data/catalog.json, tabela „Unarmed Weapons” podręcznika 1.23, s. 9606 tekstu):
 *   Hooves — STR, x1, SATS 15 · Horn(s) — 3d6+STR, x3, SATS 25 (szarża +3d6) ·
 *   Claws (Griffin/SD) — 2d10+STR, x3, SATS 25, ignoruje 10 DT · Claws (Hellhound) — 4d12+STR, x5, SATS 25, ignoruje 50 DT ·
 *   Wings — STR, x1, SATS 25 (umiejętność Unarmed: „hooves, horns, wings or claws”, s. 52) — rasy ze skrzydłami (Flight).
 * Podręcznik nie ma listy „rasa → broń”, więc przypisanie poniżej wynika z opisów ras (pazury gryfów, psów i piekielnych
 * ogarów, szarża rogiem bizona i minotaura) i z nazw w tabeli („Griffin/SD” = gryf / pies pustynny).
 */

import { BAT_PONY } from "./race-names.mjs";
export const HOOVES = "Hooves";
export const HORN = "Horn(s)";
export const CLAWS = "Claws (Griffin/SD)";
export const HELL_CLAWS = "Claws (Hellhound)";
export const WINGS = "Wings";

const H = [HOOVES];
const HH = [HOOVES, HORN];
const HW = [HOOVES, WINGS];
const HHW = [HOOVES, HORN, WINGS];

/** Klucz rasy (RACES w creation-data.mjs) → nazwy broni z katalogu. Pusta lista = brak naturalnej broni. */
export const RACE_NATURAL = {
  earth: H, unicorn: HH, pegGround: HW, pegDash: HW, pegEnclave: HW,
  griffin: [CLAWS, WINGS], zebra: H,
  alicornUnity: HHW, alicornPost: HHW, alicornGen2: HHW,
  hellhound: [HELL_CLAWS], sanddog: [CLAWS],
  bat: HW, changeling: HW, buffalo: HH, donkey: H, minotaur: HH,
  crystal: H, crystalUnicorn: HH, crystalPegasus: HW,
  giraffe: H, brahmin: H, goat: H, horse: H,
  // rasy spoza Core 1.23 (Księga 2 / zasady domowe) bez potwierdzonej broni — MG dodaje ręcznie z katalogu
  dragon: [], yaoGuai: [], robot: [], seaPony: []
};

/**
 * Rasa wpisana ręcznie na karcie (dowolny tekst, po angielsku albo po polsku) → nazwy broni; null = nie wiadomo.
 * Kolejność ma znaczenie: „Crystal Pony (unicorn)” to jednorożec, „Sea pony” to nie zwykły kucyk.
 */
const TEXT_RULES = [
  [/hell ?hound|piekieln/i, [HELL_CLAWS]],
  [/sand ?dog|diamond ?dog|\bpies\b|\bpsy\b|\bpsów\b/i, [CLAWS]],
  [/griff|gryf/i, [CLAWS, WINGS]],
  [/robot|sea ?pony|morsk|dragon|smok|yao ?guai/i, []],
  [/alicorn|alikorn/i, HHW],
  [/unicorn|jednoro|minotaur|buffalo|bizon|baw[oó]ł/i, HH],
  [BAT_PONY, HW],
  [/pega[sz]|changeling|podmie/i, HW],
  [/pony|kucyk|zebr|crystal|kryszta|donkey|osi[oe]ł|osł|giraf|żyraf|brahmin|bramin|goat|\bkoz|horse|\bkoń|\bkon\b/i, H]
];

export function naturalFromText(text) {
  const s = String(text ?? "").trim();
  if (!s) return null;
  for (const [re, names] of TEXT_RULES) if (re.test(s)) return names;
  return null;
}

/** Nazwy naturalnej broni: najpierw klucz rasy z kreatora, potem tekst z karty. null = rasa nieznana (nic nie zmieniamy). */
export function naturalWeaponsFor(raceKey, raceText) {
  if (raceKey && Object.hasOwn(RACE_NATURAL, raceKey)) return RACE_NATURAL[raceKey];
  return naturalFromText(raceText);
}

/**
 * Co zrobić z przedmiotami aktora.
 * items: [{ id, name, catalog, natural }] — natural = nazwa z katalogu, jeśli przedmiot dodała ta funkcja.
 * Usuwa tylko broń dodaną automatycznie, która nie pasuje do nowej rasy; nie dubluje broni, którą ktoś już dodał sam.
 */
export function naturalPlan(items, wanted) {
  const want = new Set(wanted ?? []);
  const remove = items.filter(i => i.natural && !want.has(i.natural)).map(i => i.id);
  const kept = items.filter(i => !remove.includes(i.id));
  const has = n => kept.some(i => i.natural === n || i.catalog === n || i.name === n);
  const create = [...want].filter(n => !has(n));
  return { create, remove };
}
