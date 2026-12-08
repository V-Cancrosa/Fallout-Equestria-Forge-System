// Podgląd rasy w Kreatorze: kucyk do obracania (8 kątów).
// Podstawa: 5 póz Stabzora (race-turn-data.mjs) + 3 odbite lustrzanie. Kolory z motywu PipBucka (CSS).
// Dodatki ras (róg, skrzydła, grzywa…) dochodzą po jednej rasie — rasa bez wpisu w RACE_TURN nie pokazuje nic.
import { TURN_BOX, TURN_VIEWS } from "./race-turn-data.mjs";
import { t } from "./i18n.mjs";

// Kolejność kątów przy obrocie: przód → ¾ przód → bok → ¾ tył → tył → (lustro) ¾ tył → bok → ¾ przód
const ANGLES = [
  ["front", false], ["qfront", false], ["side", false], ["qback", false],
  ["back", false], ["qback", true], ["side", true], ["qfront", true]
];

// Róg jednorożca: stożek od podstawy (b1–b2) do czubka (tip), lekko wygięty (bend: przesunięcie środka
// w poprzek osi), z bruzdami spirali. Współrzędne w ramce obrotu (TURN_BOX), przed odbiciem lustrzanym.
export function hornPaths({ b1, b2, tip, bend = 0, grooves = 4 }) {
  const lerp = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  const mid = lerp(b1, b2, .5), ax = [tip[0] - mid[0], tip[1] - mid[1]], len = Math.hypot(...ax), n = [-ax[1] / len, ax[0] / len];
  const bendAt = (k) => 4 * k * (1 - k) * bend; // parabola: 0 przy podstawie i czubku
  const side = (b, k) => { const p = lerp(b, tip, k), o = bendAt(k); return [p[0] + n[0] * o, p[1] + n[1] * o]; };
  const f = p => `${Math.round(p[0] * 10) / 10},${Math.round(p[1] * 10) / 10}`;
  const steps = 8, L = [], R = [];
  for (let i = 0; i <= steps; i++) { L.push(side(b1, i / steps)); R.push(side(b2, i / steps)); }
  // podstawa zaokrąglona do środka głowy
  const baseC = [mid[0] - ax[0] / len * 7, mid[1] - ax[1] / len * 7];
  const outline = `M${f(b1)} ${L.slice(1).map(p => "L" + f(p)).join(" ")} ${R.slice(0, -1).reverse().map(p => "L" + f(p)).join(" ")} Q${f(baseC)} ${f(b1)} Z`;
  const gr = [];
  for (let i = 1; i <= grooves; i++) {
    const k = i / (grooves + 1) * .92;
    gr.push(`M${f(side(b1, k - .03))} Q${f(lerp(side(b1, k), side(b2, k + .07), .5))} ${f(side(b2, k + .1))}`);
  }
  return [{ c: "fl", d: outline }, { c: "ln", d: outline, w: 5.3 }, ...gr.map(d => ({ c: "ln", d, w: 3.4 }))];
}

// Dodatki rasy na każdą z 5 póz: under — za pozą (rysowane przed nią), over — na wierzchu.
const UNICORN = {
  front: { over: hornPaths({ b1: [169, 54], b2: [201, 54], tip: [185, -22] }) },
  qfront: { over: hornPaths({ b1: [262, 64], b2: [292, 74], tip: [305, -8], bend: -2 }) },
  side: { over: hornPaths({ b1: [262, 50], b2: [294, 62], tip: [309, -16], bend: -2 }) },
  qback: { under: hornPaths({ b1: [250, 84], b2: [278, 86], tip: [280, 6], bend: -3 }) },
  back: { under: hornPaths({ b1: [176, 62], b2: [204, 62], tip: [190, 8] }) }
};

// Złożone skrzydło pegaza, widok z boku (bark z przodu w 214,300, lotki do tyłu); inne pozy — przekształcenia.
const WING_SIDE = "M214,300 C200,288 170,286 140,292 C118,296 100,302 86,312 C98,314 106,316 111,320 C103,326 97,334 94,343 "
  + "C107,341 117,339 125,341 C121,347 119,353 119,359 C133,353 145,349 157,349 C181,350 206,342 216,328 C222,318 222,306 214,300 Z";
const WING_SIDE_LINES = ["M111,320 C130,318 152,318 172,323", "M125,341 C142,337 160,337 182,339", "M206,304 C198,312 196,322 200,332"];
const WING_FAR = "M198,288 C180,272 150,266 122,272 C138,278 160,283 178,292 Z";
const wingAt = (ax, ay, sx = 1, sy = 1, far = false, rot = 0) => {
  const t = `translate(${ax},${ay}) rotate(${rot}) scale(${sx},${sy}) translate(-214,-300)`;
  if (far) return [{ c: "far", d: WING_FAR, t }, { c: "ln", d: WING_FAR, t, w: 5.3 / Math.abs(sx) }];
  return [{ c: "fl", d: WING_SIDE, t }, { c: "ln", d: WING_SIDE, t, w: 5.3 / Math.abs(sx) },
    ...WING_SIDE_LINES.map(d => ({ c: "ln", d, t, w: 3.4 / Math.abs(sx) }))];
};
// Przód i tył: skrzydła wystają po bokach (za piersią / za zadem); prawe = lustro lewego względem osi cx.
const WING_EDGE_FRONT = "M122,270 C100,272 85,291 85,312 C85,326 91,338 100,345 C98,335 100,327 104,321 C102,335 106,347 115,353 C115,341 117,333 121,327 L134,300 Z";
const WING_EDGE_BACK = "M152,262 C128,255 104,264 97,285 C93,299 97,313 105,321 C105,311 109,303 115,299 C113,311 117,323 126,329 L152,302 Z";
const edgePair = (d, cx) => {
  const m = `translate(${2 * cx},0) scale(-1,1)`;
  return [{ c: "fl", d }, { c: "ln", d, w: 5.3 }, { c: "fl", d, t: m }, { c: "ln", d, t: m, w: 5.3 }];
};
const PEGASUS = {
  front: { under: edgePair(WING_EDGE_FRONT, 181) },
  qfront: { over: wingAt(190, 282, .74, 1, false, 6) },
  side: { under: wingAt(196, 284, 1, 1, true), over: wingAt(204, 293) },
  qback: { over: wingAt(224, 311, .92, 1, false, -3) },
  back: { under: edgePair(WING_EDGE_BACK, 178) }
};

// Alikorn: dłuższy róg i większe skrzydła (rasa „Large”).
const longer = (h, k = 1.25) => ({ ...h, tip: [h.b1[0] + (h.b2[0] - h.b1[0]) / 2 + (h.tip[0] - (h.b1[0] + h.b2[0]) / 2) * k,
  h.b1[1] + (h.b2[1] - h.b1[1]) / 2 + (h.tip[1] - (h.b1[1] + h.b2[1]) / 2) * k] });
const ALICORN = {
  front: { under: edgePair(WING_EDGE_FRONT, 181).map(p => ({ ...p, t: `${p.t ?? ""} translate(181,300) scale(1.15) translate(-181,-300)`.trim() })),
    over: hornPaths(longer({ b1: [169, 54], b2: [201, 54], tip: [185, -22] })) },
  qfront: { over: [...wingAt(186, 280, .86, 1.15, false, 6), ...hornPaths(longer({ b1: [262, 64], b2: [292, 74], tip: [305, -8], bend: -2 }))] },
  side: { under: wingAt(194, 282, 1.15, 1.15, true), over: [...wingAt(204, 292, 1.15, 1.15), ...hornPaths(longer({ b1: [262, 50], b2: [294, 62], tip: [309, -16], bend: -2 }))] },
  qback: { under: hornPaths(longer({ b1: [250, 84], b2: [278, 86], tip: [280, 6], bend: -3 })), over: wingAt(226, 309, 1.06, 1.15, false, -3) },
  back: { under: [...hornPaths(longer({ b1: [176, 62], b2: [204, 62], tip: [190, 8] })),
    ...edgePair(WING_EDGE_BACK, 178).map(p => ({ ...p, t: `${p.t ?? ""} translate(178,290) scale(1.15) translate(-178,-290)`.trim() }))] }
};

// Zapas nad głową na róg (ta sama ramka dla wszystkich ras, żeby kucyk nie zmieniał rozmiaru)
const TOP = 60;

const RACE_TURN = {
  earth: {},
  unicorn: { add: UNICORN },
  pegGround: { add: PEGASUS },
  pegDash: { add: PEGASUS },
  pegEnclave: { add: PEGASUS },
  alicornUnity: { add: ALICORN },
  alicornPost: { add: ALICORN },
  alicornGen2: { add: ALICORN }
};

export const hasRaceArt = key => key in RACE_TURN;

const pathsSvg = ps => ps.map(p => `<path class="${p.c}" d="${p.d}"${p.t ? ` transform="${p.t}"` : ""}${p.w ? ` stroke-width="${p.w}"` : ""}/>`).join("");


export function viewSvg(view, mirror, race = {}) {
  const v = TURN_VIEWS[view], add = race.add?.[view];
  const body = `<g transform="${v.tf}">${pathsSvg(v.ps)}</g>`;
  const flip = mirror ? ` transform="translate(${TURN_BOX.w},0) scale(-1,1)"` : "";
  return `<g${flip}>${pathsSvg(add?.under ?? [])}${body}${pathsSvg(add?.over ?? [])}</g>`;
}

export function raceTurnHTML(key, angle = 2) {
  if (!hasRaceArt(key)) return "";
  const race = RACE_TURN[key];
  const views = ANGLES.map(([v, m], i) => `<g class="rt-view" data-i="${i}"${i === angle ? "" : " hidden"}>${viewSvg(v, m, race)}</g>`).join("");
  return `<figure class="cr-race-turn" data-angle="${angle}" tabindex="0" title="${t("Drag or use the arrows to turn")}">
    <svg viewBox="0 ${-TOP} ${TURN_BOX.w} ${TURN_BOX.h + TOP}" role="img">${views}</svg>
    <figcaption><a data-turn="-1">◀</a><span>${t("turn")}</span><a data-turn="1">▶</a></figcaption>
  </figure>`;
}

// Obrót bez przerysowania okna; onTurn zapamiętuje kąt między renderami.
export function bindRaceTurn(root, onTurn) {
  const fig = root?.querySelector(".cr-race-turn");
  if (!fig) return;
  const show = i => {
    i = ((i % 8) + 8) % 8;
    fig.dataset.angle = i;
    for (const g of fig.querySelectorAll(".rt-view")) g.hidden = Number(g.dataset.i) !== i;
    onTurn?.(i);
  };
  const cur = () => Number(fig.dataset.angle) || 0;
  for (const a of fig.querySelectorAll("[data-turn]")) a.addEventListener("click", () => show(cur() + Number(a.dataset.turn)));
  fig.addEventListener("keydown", ev => {
    if (ev.key === "ArrowLeft") { show(cur() - 1); ev.preventDefault(); }
    if (ev.key === "ArrowRight") { show(cur() + 1); ev.preventDefault(); }
  });
  // przeciąganie: co ~40 px jeden kąt
  const svg = fig.querySelector("svg");
  svg.addEventListener("pointerdown", ev => {
    const x0 = ev.clientX, a0 = cur();
    svg.setPointerCapture(ev.pointerId);
    const move = e => show(a0 - Math.round((e.clientX - x0) / 40));
    const up = () => { svg.removeEventListener("pointermove", move); svg.removeEventListener("pointerup", up); svg.removeEventListener("pointercancel", up); };
    svg.addEventListener("pointermove", move);
    svg.addEventListener("pointerup", up);
    svg.addEventListener("pointercancel", up);
  });
}
// podgląd poza Foundry (narzędzia)
export const viewSvgRace = (v, key) => viewSvg(v, false, RACE_TURN[key]);
