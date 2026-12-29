/** Profil świata jest częścią systemu, niezależną od dodatków i wyglądu. */
export const EDITIONS = Object.freeze(["1.22", "1.23"]);
export const EDITIONS_OPEN = EDITIONS;
export const EDITION_NEW_WORLD = "1.23";

/** Przy starcie, braku wartości lub nieznanym profilu używamy Legacy bez zapisu. */
export function edition() {
  let value;
  try { value = globalThis.game?.settings?.get("foe-rpg", "rulesEdition"); }
  catch { return "1.22"; }
  return EDITIONS_OPEN.includes(value) ? value : "1.22";
}
