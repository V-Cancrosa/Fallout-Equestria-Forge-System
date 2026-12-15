/**
 * Wybuch na mapie — czysta logika bez Foundry (1.23, Core I s. 58, 459 i tabele broni obszarowej).
 *   - chybienie: każdy brakujący krok MFD odsuwa epicentrum o 1d4×5 ft (rzucane) albo 1d8×5 ft (Big Guns), kierunek k8,
 *   - pierścienie co 5 ft: do 5 ft „Splash”, dalej każde 5 ft to −„AOE Inc.” kości, aż do „Max Radius”,
 *     odległość 10 ft to już trzeci pierścień (0–5, 5–10, 10–15…),
 *   - trafienie wprost (udany rzut): cel dostaje obrażenia „Direct”.
 */

/** Kierunki k8 (1 = północ, dalej zgodnie z ruchem wskazówek zegara) jako wektory jednostkowe. */
const D = Math.SQRT1_2;
export const DIR8 = [[0, -1], [D, -D], [1, 0], [D, D], [0, 1], [-D, D], [-1, 0], [-D, -D]];

/** Kość rozrzutu na każdy brakujący krok: rzucane 1d4, Big Guns (wystrzeliwane) 1d8. */
export const scatterDie = skill => (skill === "bigGuns" ? 8 : 4);

/** Przesunięcie epicentrum w stopach: { dx, dy } dla kierunku k8 (1–8) i odległości. */
export function scatterOffset(d8, feet) {
  const [ux, uy] = DIR8[(Math.max(1, Math.min(8, Math.round(Number(d8) || 1))) - 1)];
  const f = Math.max(0, Number(feet) || 0);
  return { dx: ux * f, dy: uy * f };
}

/** „6d12” → { n: 6, d: 12 }; „-2d12”, „4d20” też; „--”, puste, „None” → null. */
export function parseDice(s) {
  const m = String(s ?? "").replace(/\s+/g, "").match(/^-?(\d+)d(\d+)/i);
  return m ? { n: Number(m[1]), d: Number(m[2]) } : null;
}

/** Pierścień dla odległości od epicentrum (ft): 0 = do 5 ft włącznie, 10 ft = 2. */
export const ringOf = ft => (ft <= 5 ? 0 : Math.floor(ft / 5));

/**
 * Pierścienie obrażeń: [{ ring, from, to, formula }] do maksymalnego promienia albo do zera kości.
 * splash — „Splash” (gdy brak: obrażenia broni), inc — „AOE Inc.” (brak: bez spadku), radius — „Max Radius” w ft.
 */
export function blastRings({ splash, damage, inc, radius }) {
  const base = parseDice(splash) ?? parseDice(damage);
  const dec = parseDice(inc);
  const max = Math.max(5, Number(radius) || 5);
  const out = [];
  for (let k = 0; k * 5 < max; k++) {
    const n = base ? base.n - (dec && dec.d === base.d ? dec.n * k : 0) : 0;
    // spadek w innej kości niż obrażenia (np. 12d20 / −4d10): odejmujemy osobny rzut
    const minus = base && dec && dec.d !== base.d && k ? ` - ${dec.n * k}d${dec.d}` : "";
    if (base && n <= 0) break;
    out.push({ ring: k, from: k ? k * 5 : 0, to: Math.min(max, (k + 1) * 5), formula: base ? `${n}d${base.d}${minus}` : "" });
  }
  return out;
}

/** Odległość w stopach między punktami w pikselach (siatka: size px = distance ft). */
export const feetBetween = (a, b, grid = {}) => (Math.hypot(a.x - b.x, a.y - b.y) / (Number(grid.size) || 100)) * (Number(grid.distance) || 5);

/** Stopy → piksele. */
export const feetToPx = (ft, grid = {}) => (Number(ft) / (Number(grid.distance) || 5)) * (Number(grid.size) || 100);

/**
 * Kto w którym pierścieniu: tokens [{ id, x, y }] (środki w px) → Map(ring → [id]); poza promieniem pomija.
 * direct — id celu trafionego wprost (pierścień „direct”).
 */
export function assignRings(center, tokens, rings, grid, direct = null) {
  const max = rings.length ? rings[rings.length - 1].to : 0;
  const out = new Map();
  for (const tk of tokens) {
    const key = tk.id === direct ? "direct" : (() => {
      const ft = feetBetween(center, tk, grid);
      return ft <= max ? Math.min(ringOf(ft), rings.length - 1) : null;
    })();
    if (key === null) continue;
    out.set(key, [...(out.get(key) ?? []), tk.id]);
  }
  return out;
}
