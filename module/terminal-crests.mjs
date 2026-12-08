/**
 * Logo terminala: herb Ministerstwa (terminal ministerialny) albo znak producenta. Grafiki to pełnokolorowe SVG
 * 512×512 w assets/terminals/<klucz>.svg — każde ze swoim tłem, ramką i podpisem.
 *
 * Wstawiamy je w treść strony (nie jako <img>), żeby dało się je rysować wiązką jak dawne herby liniami: drawCrest()
 * prowadzi każdą linię od początku do końca, potem dolewa wypełnienia i napisy. Każde wstawienie dostaje własny
 * przedrostek id, bo pliki mają filtry o tych samych nazwach (glow-white, scanlines…), a kilka okien terminali
 * może być otwartych naraz. Kwadratowe tło pliku (i jego linie skanowania) odpada — logo leży wprost na ekranie.
 * Do czasu wczytania plików (chwila po starcie) zostaje zwykły <img>.
 *
 * Klucze Ministerstw (z O.I.A.) jak w MINISTRIES (terminal-data.mjs), producentów jak w TERMINAL_KINDS:
 * RobronCo (office), Stable-Tec, Enklawa (cloud), Unics, PipBuck (portable).
 */
export const CRESTS = { mas: "mas", mwt: "mwt", mop: "mop", moi: "moi", moa: "moa", mom: "mom", oia: "oia" };
export const MAKERS = { office: "office", stabletec: "stabletec", cloud: "cloud", unics: "unics", portable: "portable" };

/** Klucz pliku z logo dla typu terminala (i Ministerstwa, gdy terminal ministerialny); "" — brak logo. */
export const crestKey = (kind, ministry) => (kind === "military" ? CRESTS[ministry] : MAKERS[kind]) ?? "";

/** Ścieżka do pliku z logo w katalogu systemu. */
export const crestSrc = key => `systems/${globalThis.game?.system?.id ?? "foe-rpg"}/assets/terminals/${key}.svg`;

const SOURCES = new Map();
let loading = null;
let serial = 0;

/** Wczytuje wszystkie logo do pamięci (raz). */
export function loadCrests() {
  loading ??= Promise.all([...new Set([...Object.values(CRESTS), ...Object.values(MAKERS)])].map(async key => {
    try {
      const res = await fetch(crestSrc(key));
      if (res.ok) SOURCES.set(key, await res.text());
    } catch (err) { console.warn("foe-rpg | terminal logo", key, err); }
  }));
  return loading;
}
globalThis.Hooks?.once?.("ready", () => loadCrests());

/** Logo jako <svg> w treści strony (albo <img>, dopóki pliki się nie wczytały); `damaged` — wersja ze złomu. */
export function crestSvg(kind, ministry = null, { damaged = false } = {}) {
  const key = crestKey(kind, ministry);
  if (!key) return "";
  const cls = `term-crest${damaged ? " damaged" : ""}`;
  const src = SOURCES.get(key);
  if (!src) { loadCrests(); return `<img class="${cls}" data-crest="${key}" src="${crestSrc(key)}" alt="" aria-hidden="true" draggable="false">`; }
  const p = `crest${++serial}-`;
  return src
    // bez kwadratowego tła i linii skanowania pliku: logo leży wprost na ekranie terminala i rysuje się od zera
    .replace(/<rect width="512" height="512"[^>]*\/>/g, "")
    .replace(/\bid="([^"]+)"/g, `id="${p}$1"`)
    .replace(/url\(#([^)]+)\)/g, `url(#${p}$1)`)
    .replace(/^\s*<svg\b([^>]*?)\s(?:width|height)="\d+"/, "<svg$1")
    .replace(/^\s*<svg\b([^>]*?)\s(?:width|height)="\d+"/, "<svg$1")
    .replace(/^\s*<svg\b/, `<svg class="${cls}" data-crest="${key}" aria-hidden="true" focusable="false"`);
}

const SHAPES = "path, line, polyline, polygon, rect, circle, ellipse, text";

/** Czy animacje terminala są wyłączone (CRT wyłączony w ustawieniach albo „ogranicz ruch” w systemie). */
const still = () => document.body?.dataset.foeCrt === "off" || !!globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * Rysuje logo wiązką: linie (kontury) od początku do końca, jedna po drugiej, potem wypełnienia i napisy.
 * Linie przerywane (zęby kół, okręgi radaru) i napisy wyłaniają się z ciemności. Tło logo jest od razu.
 * Złomu nie rysuje (ma własne migotanie), przy wyłączonych animacjach nic nie robi.
 */
export function drawCrest(svg, { duration = 1600 } = {}) {
  if (!(svg instanceof SVGSVGElement) || svg.classList.contains("damaged") || still()) return;
  const els = [...svg.querySelectorAll(SHAPES)].filter(el => !el.closest("defs, pattern")
    && !(el.tagName === "rect" && el.getAttribute("width") === "512"));
  const n = els.length || 1;
  const lineTime = duration * 0.55;
  els.forEach((el, i) => {
    const cs = getComputedStyle(el);
    const delay = (i / n) * duration * 0.45;
    const timing = { duration: lineTime, delay, easing: "ease-out", fill: "backwards" };
    if (el.tagName === "text") {
      el.animate([{ opacity: 0 }, { opacity: cs.opacity }], { ...timing, delay: duration * 0.6 + delay * 0.4, duration: duration * 0.4 });
      return;
    }
    const stroked = cs.stroke !== "none" && parseFloat(cs.strokeWidth) > 0;
    const dashed = cs.strokeDasharray && cs.strokeDasharray !== "none";
    let len = 0;
    try { len = stroked && !dashed ? el.getTotalLength() : 0; } catch { len = 0; }
    if (len > 0) {
      el.animate([{ strokeDasharray: `${len} ${len}`, strokeDashoffset: len }, { strokeDasharray: `${len} ${len}`, strokeDashoffset: 0 }], timing);
    } else {
      el.animate([{ opacity: 0 }, { opacity: cs.opacity }], timing);
    }
    if (cs.fill !== "none") {
      el.animate([{ fillOpacity: 0 }, { fillOpacity: cs.fillOpacity }], { ...timing, delay: delay + lineTime * 0.7, duration: duration * 0.4 });
    }
  });
}
