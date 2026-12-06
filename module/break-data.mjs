/** Przerwa — czyste wyliczenia do ekranu (bez Foundry): licznik i lista „kto wrócił”. */

/** mm:ss (albo h:mm:ss) z milisekund. */
export function fmtClock(ms) {
  const s = Math.max(0, Math.round((Number(ms) || 0) / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const pad = n => String(n).padStart(2, "0");
  return h ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}

/**
 * Widok panelu: { left (ms albo null bez licznika), over, elapsed, players: [{ id, name, back }], backCount, meBack }.
 * `back` — zbiór (albo tablica) id graczy, którzy wrócili.
 */
export function breakView({ start = null, until = null, back = [], now = Date.now(), players = [], me = null } = {}) {
  const set = back instanceof Set ? back : new Set(back);
  const list = players.map(p => ({ ...p, back: set.has(p.id) })).sort((a, b) => Number(a.back) - Number(b.back) || a.name.localeCompare(b.name));
  return {
    left: until ? Math.max(0, until - now) : null,
    over: !!until && now >= until,
    elapsed: start ? now - start : 0,
    players: list,
    backCount: list.filter(p => p.back).length,
    meBack: set.has(me)
  };
}
