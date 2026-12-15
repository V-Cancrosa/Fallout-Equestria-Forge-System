/**
 * Ruch w walce (podręcznik 1.23, Core I s. 445 „Movement”) — czysta logika, bez Foundry (test: tools/movement-check.mjs).
 *   - jedna akcja ruchu = tyle stóp, ile prędkość z karty (już z karami za rany, okaleczenia, ciężar),
 *   - bieg = obie akcje na ruch, do 3× prędkości (zamiast 2×),
 *   - kto w tej rundzie zrobił już coś innego (strzał, unik, manewr), ma na ruch tylko jedną akcję — biec nie może,
 *   - 1.23: z ≤ 1 sprawną nogą postać się czołga — 5 ft za dwie akcje (prędkość 0 na karcie).
 */

/** Pasma zasięgu: green — 1 akcja, yellow — bieg (2 akcje), red — poza zasięgiem w tej rundzie. */
export const BANDS = { green: 0x33dd66, yellow: 0xf2c230, red: 0xe04a3a };

/**
 * Ile akcji kosztuje przejście łącznie `total` stóp w tej rundzie.
 *   speed     — prędkość na jedną akcję (ft),
 *   moveSlots — ile akcji może jeszcze pójść na ruch razem z tymi już wydanymi na ruch (2 — gdy nic innego nie robił),
 *   crawl     — prędkość 0, ale może się czołgać (5 ft za dwie akcje).
 * Zwraca { actions, band, limit, over }: actions — 0, 1 albo 2; limit — największy zasięg w tej rundzie.
 */
export function moveCost(total, { speed = 0, moveSlots = 2, crawl = false } = {}) {
  total = Math.max(0, Number(total) || 0);
  speed = Math.max(0, Number(speed) || 0);
  const slots = Math.max(0, Math.min(2, Number(moveSlots) || 0));
  const eps = 0.01;
  if (speed <= 0) {
    const limit = crawl && slots >= 2 ? 5 : 0;
    if (total <= eps) return { actions: 0, band: "green", limit, over: false };
    if (total <= limit + eps) return { actions: 2, band: "yellow", limit, over: false };
    return { actions: Math.min(2, slots), band: "red", limit, over: true };
  }
  const limit = slots >= 2 ? 3 * speed : slots >= 1 ? speed : 0;
  if (total <= eps) return { actions: 0, band: "green", limit, over: false };
  if (total <= speed + eps && slots >= 1) return { actions: 1, band: "green", limit, over: false };
  if (total <= 3 * speed + eps && slots >= 2) return { actions: 2, band: "yellow", limit, over: false };
  return { actions: slots, band: "red", limit, over: true };
}

/**
 * Stan ruchu walczącego w rundzie → ile akcji jeszcze może pójść na ruch.
 *   max — akcje w rundzie (2, w rundzie zaskoczenia 1), used — wszystkie odhaczone, moveSpent — z tego na ruch.
 */
export function moveSlots({ max = 2, used = 0, moveSpent = 0 } = {}) {
  const other = Math.max(0, (Number(used) || 0) - (Number(moveSpent) || 0));
  return Math.max(0, (Number(max) || 0) - other);
}

/**
 * Dopłata za ruch: przeszedł już `moved` ft (wydając na ruch `moveSpent` akcji) i dochodzi `add` ft.
 * Zwraca { moved, cost, charge } — nowa suma stóp, wynik moveCost dla niej i ile akcji dopisać do licznika.
 */
export function moveCharge({ moved = 0, add = 0, moveSpent = 0, max = 2, used = 0, speed = 0, crawl = false } = {}) {
  const total = Math.max(0, (Number(moved) || 0) + (Number(add) || 0));
  const cost = moveCost(total, { speed, moveSlots: moveSlots({ max, used, moveSpent }), crawl });
  const spent = Number(moveSpent) || 0;
  return { moved: total, cost, charge: Math.max(0, cost.actions - spent) };
}

/** Grupy jednoczesnych akcji (opcja „ta sama dziesiątka”, s. 444): klucz = dziesiątka, tylko grupy z ≥ 2 walczącymi. */
export function tensGroups(list) {
  const counts = new Map();
  for (const c of list) {
    if (!Number.isFinite(c?.initiative)) continue;
    const g = Math.floor(c.initiative / 10);
    counts.set(g, (counts.get(g) ?? 0) + 1);
  }
  const keys = [...counts.keys()].filter(g => counts.get(g) > 1).sort((a, b) => a - b);
  // kolejny numer grupy (do koloru) w kolejności inicjatywy
  return new Map(keys.map((g, i) => [g, { index: i, size: counts.get(g), from: g * 10, to: g * 10 + 9 }]));
}

/** Grupa danej inicjatywy (albo null, gdy nikt inny nie ma tej samej dziesiątki). */
export function groupOf(groups, initiative) {
  if (!Number.isFinite(initiative)) return null;
  return groups.get(Math.floor(initiative / 10)) ?? null;
}
