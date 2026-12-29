/**
 * Opcje Wanderer's Almanac. Profile edycji są niezależne od tego pliku.
 * foeSetting zwraca wartość efektywną dla systemu. Foundry nadal przechowuje i udostępnia
 * oryginalną preferencję, również gdy jej grupa jest wyłączona.
 */
const F = "foe-rpg";

// Wsteczna zgodność dla modułów korzystających ze starej ścieżki.
export { EDITIONS, EDITIONS_OPEN, EDITION_NEW_WORLD, edition } from "./editions/world.mjs";

/** Wizualne ustawienia Almanachu i ich wartość „wyłączone” (gdy Almanach jest wyłączony). */
export const ALMANAC_VISUALS = Object.freeze({
  uiLook: "foundry", uiWelcome: false, uiSounds: false, efsColors: false, crtEffect: false, sheetEffects: false,
  fxCombat: false, fxStatuses: false, satsTargeting: false, tokenizerFrames: false, tokenizerAuto: false,
  terminalBootAnim: false, dice3dColors: "none"
});

/** Nasze zasady (zasady domowe i z innych źródeł) i ich wartość według podręcznika 1.22 (gdy Almanach jest wyłączony). */
export const ALMANAC_RULES = Object.freeze({
  pipbuckGadgets: false,             // licznik Geigera tylko z PipBuckiem — zasada domowa (SATS wymaga PipBucka zawsze, podręcznik)
  overloadRule: "book",              // przeciążenie stopniami — zasada domowa; podręcznik: −5 ft na każde 10 lb (s. 438)
  tkThrowRule: "book",               // rzut telekinezą jednym rzutem — zasada domowa; podręcznik: Magic, potem Explosives (s. 252)
  tkHeavyThrow: false,               // rzut telekinezą rzeczy od ¼ do całego udźwigu za +1 strain — zasada domowa
  powerArmorUntrainedAgi: 0,         // dodatkowa kara AGI bez szkolenia — zasada domowa
  terminalMinigame: false,           // minigra hakowania jak w grach Fallout
  pinkCorrode: false, pinkFuse: false, pinkVariable: false, pinkResist: false, pinkScream: false, pinkAlicorns: false   // Project Horizons
});

/** Wszystko, co wyłącza Almanach: wygląd i zasady. */
export const ALMANAC = Object.freeze({ ...ALMANAC_VISUALS, ...ALMANAC_RULES });

function read(key, fallback) {
  try { return globalThis.game?.settings?.get(F, key) ?? fallback; }
  catch { return fallback; }
}

export const almanacOn = () => read("waLooks", false) === true;
export const rulesOn = () => read("waRules", false) === true;

/** Ustawienia spoza obu grup są niezależne od Almanachu. */
export function almanacKeyOn(key) {
  if (Object.hasOwn(ALMANAC_RULES, key)) return rulesOn();
  if (Object.hasOwn(ALMANAC_VISUALS, key)) return almanacOn();
  return true;
}

export function gatedValue(key, value, on) {
  return !on && Object.hasOwn(ALMANAC, key) ? ALMANAC[key] : value;
}

/** Jedyny punkt odczytu opcji dodatku. Nie przechwytuje wywołań innych modułów. */
export function foeSetting(key, fallback) {
  if (!almanacKeyOn(key)) return ALMANAC[key];
  return read(key, fallback);
}

/** Już zapisany efekt wycia PipBucka jest uśpiony po wyłączeniu chmury lub dodatku. */
export const pinkScreamOn = () => foeSetting("pinkScream", false) && foeSetting("pinkCloud", true);
