/**
 * Sekwencja uruchamiania terminala zależna od stanu ekranu (Wanderer's Almanac — nasz wygląd) i pamięć sygnatur.
 * Czyste funkcje (bez Foundry) — animację gra terminal-sheet.mjs, zapis sygnatur robi MG (terminal.mjs).
 *
 *   złom      — wolniej (×1,5), część testów najpierw się wywala, pasek się zacina i cofa, logo z podmienionymi znakami
 *               (czasem „[OBRAZ NIEDOSTĘPNY]”); zakłócenia z ziarnem = id terminala (ten sam terminal psuje się tak samo).
 *   sprawny   — jak dotąd.
 *   ministerialny — szybciej (×0,6), dodatkowe linie autoryzacji, gładki pasek, zamiast logo ASCII herb rysowany wiązką.
 *
 * Pamięć sygnatur: pierwszy kontakt gracza z terminalem — pełna sekwencja bez pomijania; potem krótka (do pominięcia).
 * Ile sygnatur terminal pamięta: złom 1 (nowy wypiera poprzedniego), sprawny 8, ministerialny bez limitu.
 */
import { t } from "./i18n.mjs";

export const SIGNATURE_SLOTS = { scrap: 1, standard: 8, vector: Infinity };
export const BOOT_SPEED = { scrap: 1.5, standard: 1, vector: 0.6 };

/** Dopisanie sygnatury (FIFO przycięte do limitu stanu ekranu); już znana — bez zmian. */
export function addSignature(list, id, grade = "standard") {
  const cur = Array.isArray(list) ? list.filter(x => x !== id) : [];
  if (Array.isArray(list) && list.includes(id)) return list;
  const limit = SIGNATURE_SLOTS[grade] ?? 8;
  const out = [...cur, id];
  return Number.isFinite(limit) ? out.slice(-limit) : out;
}

/** Losowanie z ziarnem (mulberry32 z hasha napisu) — ten sam terminal zawsze psuje się tak samo. */
export function seeded(seed) {
  let h = 1779033703;
  for (const ch of String(seed)) h = Math.imul(h ^ ch.charCodeAt(0), 3432918353), h = (h << 13) | (h >>> 19);
  let a = h >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let r = Math.imul(a ^ (a >>> 15), 1 | a);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

const NOISE = ["░", "▒", "#", "@"];
/** Zniekształcony tekst: część znaków (bez spacji) podmieniona na szum. */
export function glitch(text, rand, ratio = 0.15) {
  return [...String(text)].map(c => (c !== " " && c !== "\n" && rand() < ratio ? NOISE[Math.floor(rand() * NOISE.length)] : c)).join("");
}

/** Zniekształcone logo złomu: { art, tagline, missing } (missing — zamiast obrazka „[OBRAZ NIEDOSTĘPNY]”). */
export function scrapLogo(logo, seed) {
  const rand = seeded(`logo:${seed}`);
  const missing = rand() < 0.25;
  const shift = () => " ".repeat(rand() < 0.3 ? 1 + Math.floor(rand() * 3) : 0);
  return {
    missing,
    art: missing ? [t("[IMAGE UNAVAILABLE]")] : logo.art.map(l => `${shift()}${glitch(l, rand, 0.1 + rand() * 0.1)}`),
    tagline: logo.tagline.map(l => glitch(l, rand, 0.12))
  };
}

/**
 * Linie startowe dla stanu ekranu: [{ text, status, fail }] (fail — status w kolorze alarmu).
 * `base` — linie z bootLines(); `opts` — { known, overwritten, name, access }.
 */
export function bootScript(grade, base, seed, { known = false, overwritten = false, name = "", access = "" } = {}) {
  const split = line => { const m = /^(.*?\.{3,}\s*)(\S.*)$/.exec(String(line ?? "")); return m ? { text: m[1], status: m[2] } : { text: String(line ?? ""), status: "" }; };
  const head = base.slice(0, 3).map(split);
  if (known) {
    const lines = [...head, split(t("> SIGNATURE ........... RECOGNIZED")), split(t("> SELF-TESTS ........... SKIPPED"))];
    if (grade === "vector" && name) lines.push({ text: t("> WELCOME BACK, {name} · ACCESS: {access}", { name: String(name).toUpperCase(), access: access || "—" }), status: "" });
    lines.push(split(base.at(-1)));
    return lines;
  }
  const tests = base.slice(3, -1).map(split);
  const tail = split(base.at(-1));
  if (grade === "scrap") {
    const rand = seeded(`boot:${seed}`);
    const out = [...head];
    if (overwritten) out.push({ ...split(t("> SIGNATURE ............ UNKNOWN (slot overwritten)")), fail: true });
    for (const l of tests) {
      if (/MEMORY/i.test(l.text) || /PAMI/i.test(l.text)) { out.push({ text: l.text, status: t("37K/64K ! DAMAGED"), fail: true }); continue; }
      if (/SPELL|MATRYC/i.test(l.text)) { out.push({ text: l.text, status: `ERR 0x${(48 + Math.floor(rand() * 200)).toString(16).toUpperCase()}`, fail: true }); out.push(split(t("> RETRY ................ OK?"))); continue; }
      if (/CRYSTAL|KRYSZTA/i.test(l.text)) { out.push({ text: l.text, status: t("CRACKED {n}/5", { n: 1 + Math.floor(rand() * 3) }), fail: true }); continue; }
      out.push(l);
    }
    out.push(tail);
    return out;
  }
  const out = [...head, ...tests];
  if (grade === "vector") out.push(split(t("> MINISTRY AUTHORIZATION ... OK")), split(t("> ENCRYPTED CHANNEL ........ ACTIVE")));
  out.push(tail);
  return out;
}

/** Kroki paska złomu: zacięcia i cofnięcia (43% → 41%), na końcu 100%. */
export function scrapBarSteps(steps, seed) {
  const rand = seeded(`bar:${seed}`);
  const out = [];
  for (const s of steps) {
    out.push(s);
    if (s.pct < 95 && rand() < 0.25) out.push({ pct: Math.max(0, s.pct - 1 - Math.floor(rand() * 3)), wait: 300 + Math.floor(rand() * 500) });
  }
  if (out.at(-1)?.pct !== 100) out.push({ pct: 100, wait: 200 });
  return out;
}
