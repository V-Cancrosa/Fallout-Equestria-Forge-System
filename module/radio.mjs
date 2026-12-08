/**
 * Radio Pustkowi — kto jest na antenie w tej kampanii.
 *
 * Domyślnie DJ Pon3 (jak w opowiadaniu i podręczniku). MG może w ustawieniach świata wpisać własnego radiowca
 * (imię albo pseudonim) i wybrać, czy nadaje ZAMIAST DJ Pon3, czy OBOK niej (na spółkę). Z tego korzysta ekran przerwy
 * (slajd „na antenie”), a inne części systemu mogą wziąć listę głosów z radioHosts().
 *
 * Czyste wyliczenia (radioHostsFrom, radioSlidesFrom) nie potrzebują Foundry.
 */
import { N_ } from "./i18n.mjs";

const F = "foe-rpg";
export const PON3 = "DJ Pon3";
export const RADIO_MODES = { pon3: N_("Only DJ Pon3"), own: N_("Own radio host instead of DJ Pon3"), both: N_("Own radio host alongside DJ Pon3") };
const DEFAULT_QUOTE = N_("Stay tuned, wastelanders — we'll be right back after this.");

/** Głosy radia w kolejności: [{ name, own }]. Pusta nazwa własnego radiowca = zostaje sama DJ Pon3. */
export function radioHostsFrom({ mode = "pon3", host = "" } = {}) {
  const name = String(host ?? "").trim();
  const pon3 = { name: PON3, own: false };
  if (!name || mode === "pon3" || !(mode in RADIO_MODES)) return [pon3];
  const mine = { name, own: true };
  return mode === "own" ? [mine] : [pon3, mine];
}

/**
 * Slajdy „na antenie” na ekran przerwy: { file, motif, name, nameData, quote, raw }.
 * name/quote to klucze tłumaczeń; `raw` — cytat własnego radiowca wpisany przez MG (bez tłumaczenia).
 */
export function radioSlidesFrom({ mode = "pon3", host = "", quote = "", image = "" } = {}) {
  return radioHostsFrom({ mode, host }).map(h => h.own
    ? { file: "3.webp", src: String(image ?? "").trim() || null, motif: "radio", name: N_("{host} on air"), nameData: { host: h.name },
      quote: String(quote ?? "").trim() || DEFAULT_QUOTE, raw: !!String(quote ?? "").trim() }
    : { file: "3.webp", motif: "radio", name: N_("DJ Pon3 on air"), quote: DEFAULT_QUOTE });
}

const get = key => { try { return game.settings.get(F, key); } catch { return undefined; } };
const current = () => ({ mode: get("radioMode") ?? "pon3", host: get("radioHost") ?? "", quote: get("radioQuote") ?? "", image: get("radioImage") ?? "" });

/** Kto nadaje w tym świecie: [{ name, own }]. */
export const radioHosts = () => radioHostsFrom(current());
/** Slajdy „na antenie” dla ekranu przerwy w tym świecie. */
export const radioSlides = () => radioSlidesFrom(current());

export function registerRadioSettings() {
  game.settings.register(F, "radioMode", {
    name: "Wasteland radio: who is on air",
    hint: "DJ Pon3 alone, your own radio host instead of her, or both (e.g. a local station that relays, comments on or stands in for DJ Pon3). Used on the break screen.",
    scope: "world", config: true, type: String, default: "pon3", choices: RADIO_MODES
  });
  game.settings.register(F, "radioHost", {
    name: "Wasteland radio: your radio host",
    hint: "Name or alias of your own radio host. Empty — DJ Pon3 stays alone whatever the mode.",
    scope: "world", config: true, type: String, default: ""
  });
  game.settings.register(F, "radioQuote", {
    name: "Wasteland radio: host's catchphrase",
    hint: "What your radio host says on the break screen. Empty — the usual “Stay tuned, wastelanders…”.",
    scope: "world", config: true, type: String, default: ""
  });
  game.settings.register(F, "radioImage", {
    name: "Wasteland radio: host's picture",
    hint: "Path to a picture of your radio host for the break screen (e.g. worlds/my-world/radio-host.webp). Empty — the radio drawing.",
    scope: "world", config: true, type: String, default: "", filePicker: "image"
  });
}
