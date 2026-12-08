/**
 * Tapety przerwy — czyste wyliczenia (bez Foundry).
 *
 * Tapeta: { src, x, y, tint }. `src` — ścieżka do obrazu na serwerze MG (może zaczynać się od „@world/” = folder
 * tego świata), `x`/`y` — gdzie stoi ŚRODEK okienka „kto wrócił”, w procentach obrazu (0–100, liczone od lewego
 * górnego rogu), `tint` — kolor okienka i paska pod tapetę (#rrggbb albo pusto = kolor PipBucka).
 * Obrazy nie należą do systemu: MG wgrywa je sam (np. cudze grafiki, na które ma zgodę tylko do swojej gry).
 */

export const WALL_MODES = ["only", "radio", "mix"];
/** Rozmiar okienka na ekranie odniesienia 1920×1080 (podgląd w edytorze). */
export const REF = { w: 1920, h: 1080, bar: 88, panelW: 240, panelH: 250 };

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const num = (v, d) => (Number.isFinite(Number(v)) && String(v ?? "").trim() !== "" ? Number(v) : d);

/** Jedna tapeta po oczyszczeniu albo null (bez ścieżki). */
export function cleanWall(w) {
  const src = String(w?.src ?? "").trim();
  if (!src) return null;
  const tint = /^#[0-9a-f]{6}$/i.test(String(w?.tint ?? "").trim()) ? String(w.tint).trim().toLowerCase() : "";
  return { src, x: Math.round(clamp(num(w?.x, 85), 0, 100) * 10) / 10, y: Math.round(clamp(num(w?.y, 30), 0, 100) * 10) / 10, tint };
}

/** Lista tapet z ustawienia (albo z wklejonego JSON-a): tylko poprawne. */
export function cleanWalls(list) {
  return (Array.isArray(list) ? list : []).map(cleanWall).filter(Boolean);
}

/** „@world/…” → „worlds/<id świata>/…”. */
export function resolveSrc(src, worldId = "") {
  const s = String(src ?? "").trim();
  return worldId && s.startsWith("@world/") ? `worlds/${worldId}/${s.slice(7)}` : s;
}

/**
 * Prostokąt obrazu wpisanego w obszar (object-fit: contain): { x, y, w, h }.
 * nw/nh — naturalny rozmiar obrazu, aw/ah — obszar.
 */
export function containRect(nw, nh, aw, ah) {
  if (!(nw > 0 && nh > 0 && aw > 0 && ah > 0)) return { x: 0, y: 0, w: aw || 0, h: ah || 0 };
  const s = Math.min(aw / nw, ah / nh);
  const w = nw * s, h = nh * s;
  return { x: (aw - w) / 2, y: (ah - h) / 2, w, h };
}

/**
 * Lewy górny róg okienka (px) tak, by jego środek wypadł w punkcie x/y% obrazu, ale całe zmieściło się w obszarze
 * (margines `pad`). rect — prostokąt obrazu, pw/ph — rozmiar okienka, aw/ah — obszar.
 */
export function panelPlace({ x = 85, y = 30 } = {}, rect, pw, ph, aw, ah, pad = 10) {
  const cx = rect.x + (x / 100) * rect.w, cy = rect.y + (y / 100) * rect.h;
  return {
    left: Math.round(clamp(cx - pw / 2, pad, Math.max(pad, aw - pw - pad))),
    top: Math.round(clamp(cy - ph / 2, pad, Math.max(pad, ah - ph - pad)))
  };
}

/**
 * Slajdy przerwy po złożeniu: wbudowane (`base`, w tym slajd radia — motif „radio”) i tapety MG wg trybu:
 *   only  — same tapety, radio — tapety i slajd radia, mix — tapety przeplatane z wbudowanymi obrazami.
 * Bez tapet — zawsze wbudowane.
 */
export function mixSlides(base, walls, mode = "only") {
  if (!walls.length) return base;
  if (mode === "radio") return [...walls, ...base.filter(s => s.motif === "radio")];
  if (mode === "mix") {
    const out = [], n = Math.max(base.length, walls.length);
    for (let k = 0; k < n; k++) { if (walls[k]) out.push(walls[k]); if (base[k]) out.push(base[k]); }
    return out;
  }
  return walls;
}
