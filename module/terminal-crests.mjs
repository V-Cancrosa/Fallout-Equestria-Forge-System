/**
 * Logo terminala: herb Ministerstwa (terminal ministerialny) albo znak producenta. Grafiki to pełnokolorowe SVG
 * 512×512 w assets/terminals/<klucz>.svg — każde ze swoim tłem, ramką i podpisem. Wstawiamy je jako <img>, a nie
 * w treść strony: mają własne filtry poświaty o tych samych id (glow-white, scanlines…), które w jednym dokumencie
 * gryzłyby się między sobą i z innymi oknami terminali.
 *
 * Klucze Ministerstw jak w MINISTRIES (terminal-data.mjs), producentów jak w TERMINAL_KINDS:
 * RobronCo (office), Stable-Tec, Enklawa (cloud), Unics, PipBuck (portable).
 * assets/terminals/oia.svg (Biuro Spraw Międzyministerialnych) czeka na terminal tego typu — jeszcze go nie ma.
 */
export const CRESTS = { mas: "mas", mwt: "mwt", mop: "mop", moi: "moi", moa: "moa", mom: "mom" };
export const MAKERS = { office: "office", stabletec: "stabletec", cloud: "cloud", unics: "unics", portable: "portable" };

/** Klucz pliku z logo dla typu terminala (i Ministerstwa, gdy terminal ministerialny); "" — brak logo. */
export const crestKey = (kind, ministry) => (kind === "military" ? CRESTS[ministry] : MAKERS[kind]) ?? "";

/** Ścieżka do pliku z logo w katalogu systemu. */
export const crestSrc = key => `systems/${globalThis.game?.system?.id ?? "foe-rpg"}/assets/terminals/${key}.svg`;

/** Logo jako <img>; `damaged` — wersja ze złomu (przygaszona, poszarpana, migocząca). */
export function crestSvg(kind, ministry = null, { damaged = false } = {}) {
  const key = crestKey(kind, ministry);
  return key ? `<img class="term-crest${damaged ? " damaged" : ""}" src="${crestSrc(key)}" alt="" aria-hidden="true" draggable="false">` : "";
}
