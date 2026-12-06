/**
 * Herby sześciu Ministerstw do ekranu ministerialnego (wektorowego) — same linie, bez wypełnień, rysowane według
 * kanonu Fallout: Equestria (nie kopie fanartów). viewBox 0 0 200 200; kolor i poświata z CSS (--term).
 * Klucze jak w MINISTRIES (terminal-data.mjs).
 */
export const CRESTS = {
  mas: `<path d="M100 18 L111 89 L182 100 L111 111 L100 182 L89 111 L18 100 L89 89 Z"/><path d="M100 55 L105 95 L145 100 L105 105 L100 145 L95 105 L55 100 L95 95 Z"/><path d="M80 82 L40 50 M78 88 L28 70 M78 94 L22 92 M120 82 L160 50 M122 88 L172 70 M122 94 L178 92"/>`,
  mwt: `<circle cx="100" cy="100" r="58"/><circle cx="100" cy="100" r="44"/><path d="M100 30 V42 M100 158 V170 M30 100 H42 M158 100 H170 M51 51 L59 59 M149 51 L141 59 M51 149 L59 141 M149 149 L141 141"/><path d="M86 82 a14 14 0 1 0 28 0 a14 14 0 1 0 -28 0 M100 68 q4 -10 12 -10"/><path d="M70 118 a12 12 0 1 0 24 0 a12 12 0 1 0 -24 0 M106 118 a12 12 0 1 0 24 0 a12 12 0 1 0 -24 0"/>`,
  mop: `<path d="M80 20 H120 V80 H180 V120 H120 V180 H80 V120 H20 V80 H80 Z"/><path d="M100 100 C80 70 60 78 68 96 C72 104 86 104 100 100 C86 104 76 120 88 128 C96 132 100 116 100 100"/><path d="M100 100 C120 70 140 78 132 96 C128 104 114 104 100 100 C114 104 124 120 112 128 C104 132 100 116 100 100"/>`,
  moi: `<path d="M100 30 L122 64 L100 98 L78 64 Z"/><path d="M66 96 L88 130 L66 164 L44 130 Z"/><path d="M134 96 L156 130 L134 164 L112 130 Z"/><path d="M20 100 H40 M160 100 H180 M100 110 V178"/>`,
  moa: `<path d="M108 30 L80 104 H102 L88 170 L128 88 H104 L122 30 Z"/><path d="M78 80 L30 50 L44 72 L20 70 L40 90 L22 98 L70 100"/><path d="M134 80 L170 50 L158 72 L180 70 L162 90 L178 98 L132 100"/>`,
  mom: `<ellipse cx="78" cy="70" rx="24" ry="30"/><ellipse cx="122" cy="70" rx="24" ry="30"/><ellipse cx="100" cy="102" rx="24" ry="30"/><path d="M78 100 Q72 140 96 178 M122 100 Q128 140 104 178 M100 132 Q96 156 100 178"/><path d="M40 160 H70 M130 160 H160"/>`
};

/**
 * Znaki producentów (pozostałe typy terminali) — rysowane od zera, po kucykowemu, nie kopie logotypów z gier Fallout:
 * RobronCo — robot-biurko z dwoma oczkami (jak logo ASCII przy rozruchu), Stable-Tec — koło drzwi Stajni z podkową,
 * chmurowy (Enklawa) — chmura z błyskawicą i skrzydłami, Unics — trzy stanowiska (system wielu użytkowników),
 * przenośny — terminal ręczny z anteną i iskrą baterii.
 */
export const MAKERS = {
  office: `<path d="M42 38 L62 58 M158 38 L138 58"/><rect x="58" y="56" width="84" height="66" rx="10"/><circle cx="84" cy="85" r="9"/><circle cx="116" cy="85" r="9"/><path d="M86 108 H114 M93 102 V114 M100 102 V114 M107 102 V114"/><path d="M72 122 L62 158 H138 L128 122"/><path d="M44 158 H156"/>`,
  stabletec: `<circle cx="100" cy="100" r="70"/><circle cx="100" cy="100" r="46"/><path d="M167.6 118.1 L181.1 121.7 M149.5 149.5 L159.4 159.4 M118.1 167.6 L121.7 181.1 M81.9 167.6 L78.3 181.1 M50.5 149.5 L40.6 159.4 M32.4 118.1 L18.9 121.7 M32.4 81.9 L18.9 78.3 M50.5 50.5 L40.6 40.6 M81.9 32.4 L78.3 18.9 M118.1 32.4 L121.7 18.9 M149.5 50.5 L159.4 40.6 M167.6 81.9 L181.1 78.3"/><path d="M80 120 V95 a20 20 0 0 1 40 0 V120 M72 120 H88 M112 120 H128"/><path d="M86 98 h0 M114 98 h0" stroke-width="5"/>`,
  cloud: `<path d="M52 124 a30 30 0 0 1 18 -56 a40 40 0 0 1 72 6 a28 28 0 0 1 8 50 Z"/><path d="M106 92 L90 128 H108 L96 166 L132 116 H112 L124 92 Z"/><path d="M36 150 Q60 138 84 150 M116 150 Q140 138 164 150"/>`,
  unics: `<rect x="30" y="38" width="88" height="62"/><rect x="56" y="64" width="88" height="62"/><rect x="82" y="90" width="88" height="62"/><path d="M94 112 L104 120 L94 128 M110 130 H128"/>`,
  portable: `<rect x="60" y="52" width="80" height="118" rx="10"/><rect x="72" y="66" width="56" height="44"/><path d="M140 72 L164 32"/><circle cx="165" cy="28" r="5"/><path d="M84 128 H116 M84 142 H116"/><path d="M104 150 L96 162 H106 L98 174"/>`
};

/** Znak terminala: herb Ministerstwa (terminal ministerialny) albo znak producenta. */
export const crestKey = (kind, ministry) => (kind === "military" ? CRESTS[ministry] : MAKERS[kind]) ?? "";

/** Herb jako <svg>; `damaged` — wersja ze złomu (linie z przerwami, bez rysowania). */
export function crestSvg(kind, ministry = null, { damaged = false } = {}) {
  const body = crestKey(kind, ministry);
  return body ? `<svg class="term-crest${damaged ? " damaged" : ""}" viewBox="0 0 200 200" aria-hidden="true">${body}</svg>` : "";
}
