/**
 * Protokół zasad świata: edycja podręcznika (Legacy 1.22 albo 1.23 — zasady zależne od edycji: edition.mjs) i dodatek
 * „Wanderer's Almanac” — wszystko, co nasze ponad podręcznik. Na razie Almanach obejmuje wygląd (obudowa PipBucka,
 * motyw, drabinka wyglądów kart, animacje, efekty, dźwięki, kości) i nasze zasady (zasady domowe, Project Horizons,
 * minigra hakowania, rasa podmieńców, oznaczenie „Porażony” broni Shock). Bez Almanachu działają zasady podręcznika.
 *
 * Bez Almanachu karty mają bazowy wygląd „rulebook” (jak karta z podręcznika), a wizualne ustawienia Almanachu
 * czytają się jako wyłączone — przez jedną nakładkę na game.settings.get, żeby nie zmieniać każdego modułu z osobna.
 * Plik bez importów Foundry — skins.mjs i testy mogą go wczytać.
 */
const F = "foe-rpg";

export const EDITIONS = ["1.22", "1.23"];
/** Edycje, które można wybrać. 1.23 (Core I + Core II) to od grudnia 2026 podstawowy, publiczny zbiór zasad systemu. */
export const EDITIONS_OPEN = ["1.22", "1.23"];
/** Edycja nowych światów (istniejące bez zapisanego protokołu zostają przy 1.22 — kampania nie zmienia zasad sama). */
export const EDITION_NEW_WORLD = "1.23";

/** Wizualne ustawienia Almanachu i ich wartość „wyłączone” (gdy Almanach jest wyłączony). */
export const ALMANAC_VISUALS = {
  uiLook: "foundry", uiWelcome: false, uiSounds: false, efsColors: false, crtEffect: false, sheetEffects: false,
  fxCombat: false, fxStatuses: false, satsTargeting: false, tokenizerFrames: false, tokenizerAuto: false,
  terminalBootAnim: false, dice3dColors: "none"
};

/** Nasze zasady (zasady domowe i z innych źródeł) i ich wartość według podręcznika 1.22 (gdy Almanach jest wyłączony). */
export const ALMANAC_RULES = {
  pipbuckGadgets: false,             // licznik Geigera tylko z PipBuckiem — zasada domowa (SATS wymaga PipBucka zawsze, podręcznik)
  overloadRule: "book",              // przeciążenie stopniami — zasada domowa; podręcznik: −5 ft na każde 10 lb (s. 438)
  tkThrowRule: "book",               // rzut telekinezą jednym rzutem — zasada domowa; podręcznik: Magic, potem Explosives (s. 252)
  tkHeavyThrow: false,               // rzut telekinezą rzeczy od ¼ do całego udźwigu za +1 strain — zasada domowa
  powerArmorUntrainedAgi: 0,         // dodatkowa kara AGI bez szkolenia — zasada domowa
  terminalMinigame: false,           // minigra hakowania jak w grach Fallout
  pinkCorrode: false, pinkFuse: false, pinkVariable: false, pinkResist: false, pinkScream: false, pinkAlicorns: false   // Project Horizons
};

/** Wszystko, co wyłącza Almanach: wygląd i zasady. */
export const ALMANAC = { ...ALMANAC_VISUALS, ...ALMANAC_RULES };

let rawGet = null;
const read = (key, fallback) => {
  try { return (rawGet ?? globalThis.game?.settings?.get?.bind(globalThis.game.settings))(F, key); } catch { return fallback; }
};

/** Nasz wygląd (Wanderer's Almanac) — ustawienie świata, domyślnie wyłączone. */
export const almanacOn = () => read("waLooks", false) === true;
/** Nasze zasady (Wanderer's Almanac) — ustawienie świata, domyślnie wyłączone. */
export const rulesOn = () => read("waRules", false) === true;
/** Edycja zasad świata. */
export const edition = () => (EDITIONS_OPEN.includes(read("rulesEdition", "1.22")) ? read("rulesEdition", "1.22") : "1.22");

/** Wartość ustawienia po uwzględnieniu Almanachu (czysta funkcja — do testów). */
export function gatedValue(key, value, on) {
  if (on || !(key in ALMANAC)) return value;
  return ALMANAC[key];
}

/** Czy ustawienie z Almanachu działa: wygląd — gdy włączony nasz wygląd, zasada — gdy nasze zasady. */
export const almanacKeyOn = key => (key in ALMANAC_RULES ? rulesOn() : almanacOn());

/** Nakładka na game.settings.get: wizualne ustawienia Almanachu czytają się jako wyłączone, gdy Almanach jest wyłączony. */
export function installAlmanacGate(settings) {
  if (!settings || settings._foeAlmanacGate) return;
  rawGet = settings.get.bind(settings);
  settings.get = function (ns, key, ...rest) {
    const v = rawGet(ns, key, ...rest);
    if (ns !== F || !(key in ALMANAC)) return v;
    return gatedValue(key, v, almanacKeyOn(key));
  };
  settings._foeAlmanacGate = true;
}
