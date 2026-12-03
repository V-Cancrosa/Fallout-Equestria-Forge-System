/**
 * Protokół zasad świata: edycja podręcznika (Legacy 1.22, 1.23 — na razie zablokowana) i dodatek
 * „Wanderer's Almanac” — wszystko, co nasze ponad podręcznik. Na razie Almanach obejmuje wygląd (obudowa PipBucka,
 * motyw, drabinka wyglądów kart, animacje, efekty, dźwięki, kości); zasady domowe dołączą po przeglądzie inwentarza.
 *
 * Bez Almanachu karty mają bazowy wygląd „rulebook” (jak karta z podręcznika), a wizualne ustawienia Almanachu
 * czytają się jako wyłączone — przez jedną nakładkę na game.settings.get, żeby nie zmieniać każdego modułu z osobna.
 * Plik bez importów Foundry — skins.mjs i testy mogą go wczytać.
 */
const F = "foe-rpg";

export const EDITIONS = ["1.22", "1.23"];
/** Edycje, które można dziś wybrać (1.23 czeka na zgodę autora — repozytorium systemu jest publiczne). */
export const EDITIONS_OPEN = ["1.22"];

/** Wizualne ustawienia Almanachu i ich wartość „wyłączone” (gdy Almanach jest wyłączony). */
export const ALMANAC_VISUALS = {
  uiTheme: false, uiWelcome: false, uiSounds: false, efsColors: false, crtEffect: false, sheetEffects: false,
  fxCombat: false, fxStatuses: false, satsTargeting: false, tokenizerFrames: false, tokenizerAuto: false,
  terminalBootAnim: false, dice3dColors: "none"
};

let rawGet = null;
const read = (key, fallback) => {
  try { return (rawGet ?? globalThis.game?.settings?.get?.bind(globalThis.game.settings))(F, key); } catch { return fallback; }
};

/** Czy Almanach jest włączony w tym świecie (domyślnie tak — istniejące kampanie grają jak dotąd). */
export const almanacOn = () => read("almanac", true) !== false;
/** Edycja zasad świata. */
export const edition = () => (EDITIONS_OPEN.includes(read("rulesEdition", "1.22")) ? read("rulesEdition", "1.22") : "1.22");

/** Wartość ustawienia po uwzględnieniu Almanachu (czysta funkcja — do testów). */
export function gatedValue(key, value, on) {
  if (on || !(key in ALMANAC_VISUALS)) return value;
  return ALMANAC_VISUALS[key];
}

/** Nakładka na game.settings.get: wizualne ustawienia Almanachu czytają się jako wyłączone, gdy Almanach jest wyłączony. */
export function installAlmanacGate(settings) {
  if (!settings || settings._foeAlmanacGate) return;
  rawGet = settings.get.bind(settings);
  settings.get = function (ns, key, ...rest) {
    const v = rawGet(ns, key, ...rest);
    if (ns !== F || !(key in ALMANAC_VISUALS)) return v;
    return gatedValue(key, v, almanacOn());
  };
  settings._foeAlmanacGate = true;
}
