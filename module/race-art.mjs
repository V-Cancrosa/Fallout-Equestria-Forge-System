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

// Kucyk nietoperzowy / thestral: złożone skrzydło błoniaste (kości palców, zatoki brzegu, pazurek) i kitki na uszach.
const BAT_SIDE = "M214,300 C190,289 150,287 124,290 L108,280 L117,297 C112,314 121,331 138,345 Q149,330 167,347 Q178,333 197,337 "
  + "Q205,326 217,325 C223,316 222,306 214,300 Z";
const BAT_LINES = ["M124,293 L138,343", "M126,294 L166,345", "M130,295 L196,335"];
const batAt = (ax, ay, sx = 1, sy = 1, rot = 0) => {
  const t = `translate(${ax},${ay}) rotate(${rot}) scale(${sx},${sy}) translate(-214,-300)`;
  return [{ c: "fl", d: BAT_SIDE, t }, ...BAT_LINES.map(d => ({ c: "ln", d, t, w: 3 / Math.abs(sx) })), { c: "ln", d: BAT_SIDE, t, w: 5.3 / Math.abs(sx) }];
};
const BAT_EDGE_FRONT = "M122,270 C104,270 90,282 84,298 L76,290 L80,306 C80,318 86,326 92,330 Q96,320 102,322 Q102,334 112,338 Q114,328 120,326 L134,300 Z";
const BAT_EDGE_BACK = "M152,262 C130,256 110,262 100,276 L91,268 L94,286 C92,300 96,310 102,316 Q106,306 112,307 Q112,320 122,324 Q124,314 130,312 L152,302 Z";
// kitka na czubku ucha (tx,ty), lekko odchylona o kąt a
const tuft = (tx, ty, a = 0) => {
  const d = `M-8,12 L-6,-6 L-2,3 L1,-12 L4,2 L8,-5 L8,12 Z`;
  const t = `translate(${tx},${ty}) rotate(${a})`;
  return [{ c: "fl", d, t }, { c: "ln", d: "M-8,12 L-6,-6 L-2,3 L1,-12 L4,2 L8,-5 L8,12", t, w: 4 }];
};
const BAT = {
  front: { under: edgePair(BAT_EDGE_FRONT, 181), over: [...tuft(99, 17, -14), ...tuft(272, 20, 14)] },
  qfront: { over: [...batAt(190, 282, .74, 1, 6), ...tuft(184, 18, -8), ...tuft(258, 15, 6)] },
  side: { over: [...batAt(204, 293), ...tuft(181, 14, -4)] },
  qback: { over: [...batAt(224, 311, .92, 1, -3), ...tuft(226, 44, -6), ...tuft(312, 43, 8)] },
  back: { under: edgePair(BAT_EDGE_BACK, 178), over: [...tuft(108, 34, -10), ...tuft(262, 37, 10)] }
};

const r1 = n => Math.round(n * 10) / 10;

// Podmieniec: krzywy, poszarpany róg, przezroczyste owadzie skrzydła (ostrza z żyłkami) i dziury w nogach.
function jaggedHorn({ b1, b2, tip, bend = 6 }) {
  const lerp = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  const mid = lerp(b1, b2, .5), ax = [tip[0] - mid[0], tip[1] - mid[1]], len = Math.hypot(...ax), n = [-ax[1] / len, ax[0] / len];
  const side = (b, k, j = 0) => { const p = lerp(b, tip, k), o = 4 * k * (1 - k) * bend + j; return [p[0] + n[0] * o, p[1] + n[1] * o]; };
  const f = p => `${r1(p[0])},${r1(p[1])}`, steps = 6, L = [], R = [];
  for (let i = 0; i <= steps; i++) { const k = i / steps; L.push(side(b1, k, i % 2 && i < steps ? -3.5 : 0)); R.push(side(b2, k)); }
  const d = `M${f(b1)} ${L.slice(1).map(p => "L" + f(p)).join(" ")} ${R.slice(0, -1).reverse().map(p => "L" + f(p)).join(" ")} Z`;
  return [{ c: "fl", d }, { c: "ln", d, w: 5 }];
}
function blade(a, b, w = 26, hole = true) { // owadzie skrzydło od nasady a do końca b
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, nx = -uy, ny = ux;
  const P = (k, o) => [a[0] + ux * L * k + nx * o, a[1] + uy * L * k + ny * o], f = p => `${r1(p[0])},${r1(p[1])}`;
  const d = `M${f(P(0, -3))} C${f(P(.25, -w * .9))} ${f(P(.9, -w * .85))} ${f(P(1, 0))} C${f(P(.92, w * .55))} ${f(P(.3, w * .6))} ${f(P(0, 3))} Z`;
  const veins = [`M${f(P(.02, 0))} Q${f(P(.5, -3))} ${f(P(.96, -2))}`, `M${f(P(.3, -2))} L${f(P(.62, -w * .4))}`, `M${f(P(.45, -1))} L${f(P(.8, w * .3))}`];
  const out = [{ c: "wx", d }, ...veins.map(v => ({ c: "ln", d: v, w: 2.4 })), { c: "ln", d, w: 4 }];
  if (hole) for (const [k, o, r] of [[.7, -w * .25, 5], [.42, w * .2, 3.5]]) { const h = P(k, o); out.push({ c: "hole", d: `M${r1(h[0] - r)},${r1(h[1])} a${r},${r} 0 1,0 ${2 * r},0 a${r},${r} 0 1,0 ${-2 * r},0 Z` }, { c: "ln", d: `M${r1(h[0] - r)},${r1(h[1])} a${r},${r} 0 1,0 ${2 * r},0 a${r},${r} 0 1,0 ${-2 * r},0 Z`, w: 2.4 }); }
  return out;
}
const legHole = (x, y, a = 0, s = 1) => {
  const d = `M0,-13 C7,-12 9,-2 7,6 C5,12 -3,14 -6,8 C-9,2 -7,-12 0,-13 Z`, t = `translate(${x},${y}) rotate(${a}) scale(${s})`;
  return [{ c: "hole", d, t }, { c: "ln", d, t, w: 4 / s }];
};
const CHANGELING = {
  front: { under: [...blade([140, 268], [92, 200], 24, false), ...blade([222, 268], [270, 200], 24, false)],
    over: [...jaggedHorn({ b1: [171, 54], b2: [199, 54], tip: [190, -16], bend: 5 }), ...legHole(135, 470, 4), ...legHole(229, 470, -4)] },
  qfront: { over: [...jaggedHorn({ b1: [262, 64], b2: [290, 74], tip: [302, -2], bend: 6 }), ...blade([170, 262], [60, 238], 30),
    ...legHole(163, 472, 2), ...legHole(56, 476, 12, .9)] },
  side: { over: [...jaggedHorn({ b1: [262, 50], b2: [292, 62], tip: [306, -10], bend: 7 }), ...blade([186, 272], [30, 244], 34),
    ...legHole(199, 470, 0), ...legHole(44, 476, 8)] },
  qback: { under: jaggedHorn({ b1: [250, 84], b2: [276, 86], tip: [282, 12], bend: 5 }),
    over: [...blade([206, 290], [60, 292], 38), ...legHole(242, 482, -2), ...legHole(132, 486, 4), ...legHole(50, 486, 10, .9)] },
  back: { under: jaggedHorn({ b1: [176, 62], b2: [204, 62], tip: [192, 12], bend: 4 }),
    over: [...blade([170, 262], [138, 330], 24), ...blade([190, 262], [222, 330], 24), ...legHole(129, 472, 3), ...legHole(238, 472, -3)] }
};

// Osioł: długie uszy (liść od podstawy b1–b2 do czubka, ciemny koniec) i ogon z kitką.
function longEar(b1, b2, tip, bulge = 10) {
  const f = p => `${r1(p[0])},${r1(p[1])}`, mid = [(b1[0] + b2[0]) / 2, (b1[1] + b2[1]) / 2];
  const ax = [tip[0] - mid[0], tip[1] - mid[1]], L = Math.hypot(...ax), n = [-ax[1] / L, ax[0] / L];
  const c1 = [b1[0] + ax[0] * .55 - n[0] * bulge, b1[1] + ax[1] * .55 - n[1] * bulge], c2 = [b2[0] + ax[0] * .55 + n[0] * bulge, b2[1] + ax[1] * .55 + n[1] * bulge];
  const d = `M${f(b1)} Q${f(c1)} ${f(tip)} Q${f(c2)} ${f(b2)} Z`;
  const q = (a, c, b, t) => [(1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1]];
  const e1 = q(b1, c1, tip, .78), e2 = q(tip, c2, b2, .22);
  const tipD = `M${f(e1)} L${f(tip)} L${f(e2)} Q${f([(e1[0] + e2[0]) / 2 - ax[0] * .04, (e1[1] + e2[1]) / 2 - ax[1] * .04])} ${f(e1)} Z`;
  const inner = `M${f([mid[0] + ax[0] * .12, mid[1] + ax[1] * .12])} Q${f([mid[0] + ax[0] * .5 + n[0] * 3, mid[1] + ax[1] * .5 + n[1] * 3])} ${f([mid[0] + ax[0] * .72, mid[1] + ax[1] * .72])}`;
  return [{ c: "fl", d }, { c: "st", d: tipD }, { c: "ln", d: inner, w: 3.4 }, { c: "ln", d: d.slice(0, -2), w: 5.3 }];
}
const DONKEY = {
  front: { over: [...longEar([78, 104], [124, 78], [84, -48], 14), ...longEar([240, 78], [292, 104], [288, -46], 14)] },
  qfront: { under: zebraTail([66, 304], [50, 350], [52, 390], 30),
    over: [...longEar([226, 62], [276, 58], [262, -46], 12), ...longEar([152, 128], [202, 96], [168, -40], 13)] },
  side: { under: zebraTail([48, 300], [26, 340], [30, 386], 32), over: longEar([152, 124], [205, 92], [160, -46], 13) },
  qback: { over: [...longEar([188, 96], [240, 72], [214, -30], 12), ...longEar([266, 130], [328, 104], [318, -42], 14), ...zebraTail([76, 306], [58, 346], [60, 390], 32)] },
  back: { over: [...longEar([86, 118], [138, 80], [96, -40], 14), ...longEar([230, 80], [284, 118], [272, -38], 14), ...zebraTail([182, 300], [182, 346], [182, 386], 30)] }
};

// Kryształowe kucyki: mozaika ścianek (siatka trójkątów z deterministycznym rozrzutem) przycięta do ciała + iskry.
const FACETS = (() => {
  const step = 50, rows = 15, cols = 9, pts = [];
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - .5;
  for (let r = 0; r <= rows; r++) { pts.push([]); for (let c = 0; c <= cols; c++) pts[r].push([-20 + c * step + (r % 2) * step / 2 + rnd() * 30, -90 + r * step * .85 + rnd() * 26]); }
  const f = p => `${r1(p[0])},${r1(p[1])}`, tri = (a, b, c) => `M${f(a)} L${f(b)} L${f(c)} Z`;
  const lines = [], lit = [], dim = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const a = pts[r][c], b = pts[r][c + 1], d = pts[r + 1][c], e = pts[r + 1][c + 1];
    const t1 = r % 2 ? [a, b, d] : [a, b, e], t2 = r % 2 ? [b, d, e] : [a, d, e];
    lines.push(tri(...t1), tri(...t2));
    for (const t of [t1, t2]) { const k = rnd(); if (k > .28) lit.push(tri(...t)); else if (k < -.3) dim.push(tri(...t)); }
  }
  return [{ d: lit.join(" "), w: 0, c: "fc-lit" }, { d: dim.join(" "), w: 0, c: "fc-dim" }, { d: lines.join(" "), w: 1.6, c: "fc-lines" }];
})();
const sparkle = (x, y, r = 9) => {
  const d = `M${x},${y - r} Q${x + r * .18},${y - r * .18} ${x + r},${y} Q${x + r * .18},${y + r * .18} ${x},${y + r} Q${x - r * .18},${y + r * .18} ${x - r},${y} Q${x - r * .18},${y - r * .18} ${x},${y - r} Z`;
  return [{ c: "spark", d }];
};
const CRYSTAL = {
  front: { stripes: FACETS, over: [...sparkle(80, 300), ...sparkle(290, 220, 7), ...sparkle(250, 420, 6)] },
  qfront: { stripes: FACETS, over: [...sparkle(60, 280), ...sparkle(300, 120, 7), ...sparkle(250, 400, 6)] },
  side: { stripes: FACETS, over: [...sparkle(30, 260), ...sparkle(330, 90, 7), ...sparkle(300, 380, 6)] },
  qback: { stripes: FACETS, over: [...sparkle(60, 260), ...sparkle(330, 120, 7), ...sparkle(300, 380, 6)] },
  back: { stripes: FACETS, over: [...sparkle(80, 260), ...sparkle(290, 200, 7), ...sparkle(280, 400, 6)] }
};
// Złożenie dodatków kilku ras (np. kryształ + róg)
const mergeAdd = (...adds) => Object.fromEntries(["front", "qfront", "side", "qback", "back"].map(v => [v, {
  under: adds.flatMap(a => a[v]?.under ?? []), over: adds.flatMap(a => a[v]?.over ?? []), stripes: adds.flatMap(a => a[v]?.stripes ?? [])
}]));

// Zebra: paski (linie przycięte do kształtu ciała), krótki irokez wzdłuż karku i ogon z kitką.
// Irokez: grzebień wzdłuż linii pts (od potylicy do kłębu), kolce na zewnątrz (side: 1 = w lewo od kierunku linii, -1 = w prawo)
function mohawk(pts, side = 1, w = [7, 17], n = 9) {
  const at = k => { // łamana → punkt i kierunek
    const segs = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]));
    let d = k * segs.reduce((a, b) => a + b, 0), i = 0;
    while (i < segs.length - 1 && d > segs[i]) d -= segs[i++];
    const a = pts[i], b = pts[i + 1], t = Math.min(1, d / segs[i]);
    return { p: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], dir: [(b[0] - a[0]) / segs[i], (b[1] - a[1]) / segs[i]] };
  };
  const out = [], inn = [];
  for (let i = 0; i <= 2 * n; i++) {
    const { p, dir } = at(i / (2 * n)), nx = dir[1] * side, ny = -dir[0] * side;
    const taper = Math.sin(Math.PI * Math.min(1, .15 + .85 * i / (2 * n))) * .6 + .4;
    const o = (i % 2 ? w[1] : w[0]) * taper;
    out.push(`${r1(p[0] + nx * o)},${r1(p[1] + ny * o)}`);
    inn.push(`${r1(p[0] - nx * 4)},${r1(p[1] - ny * 4)}`);
  }
  const d = `M${inn[0]} L${out.join(" L")} L${inn.reverse().join(" L")} Z`;
  return [{ c: "st", d }, { c: "ln", d, w: 4.4 }];
}
// Ogon zebry: cienki trzon i kitka na końcu
function zebraTail(root, mid, end, tuft = 30) {
  const stalk = `M${root} Q${mid} ${end}`;
  const [ex, ey] = end, dx = ex - mid[0], dy = ey - mid[1], L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
  const tip = [ex + ux * tuft * 1.9, ey + uy * tuft * 1.9], nx = -uy, ny = ux, hw = tuft * .42;
  const f = p => `${r1(p[0])},${r1(p[1])}`;
  const tuftD = `M${f([ex - ux * 6, ey - uy * 6])} C${f([ex + nx * hw, ey + ny * hw])} ${f([tip[0] + nx * hw * 1.1, tip[1] + ny * hw * 1.1 - 4])} ${f(tip)}`
    + ` L${f([tip[0] - nx * 4 - ux * 8, tip[1] - ny * 4 - uy * 8])} L${f([tip[0] - nx * 9 + ux * 2, tip[1] - ny * 9 + uy * 2])}`
    + ` C${f([ex - nx * hw * 1.2 + ux * 20, ey - ny * hw * 1.2 + uy * 20])} ${f([ex - nx * hw, ey - ny * hw])} ${f([ex - ux * 6, ey - uy * 6])} Z`;
  return [{ c: "ln", d: stalk, w: 13 }, { c: "flst", d: stalk, w: 5.5 }, { c: "st", d: tuftD }, { c: "ln", d: tuftD, w: 4.4 }];
}
const legBands = [434, 456, 478, 500, 522].map(y => ({ d: `M0,${y} L369,${y + 4}`, w: 10 }));
const ln = (pts, w = 10) => ({ d: "M" + pts.map(p => p.join(",")).join(" L"), w });
const ZEBRA = {
  front: {
    under: mohawk([[150, 48], [168, 40], [186, 38], [204, 40], [222, 48]], 1, [4, 14], 7),
    stripes: [...legBands, ln([[120, 268], [181, 300], [245, 268]]), ln([[118, 296], [181, 330], [248, 296]]), ln([[120, 324], [181, 356], [248, 324]]),
      ln([[130, 236], [235, 236]], 9), ln([[132, 258], [235, 258]], 9),
      ln([[166, 52], [172, 92]], 7), ln([[198, 52], [192, 92]], 7), ln([[182, 50], [182, 78]], 6)]
  },
  qfront: {
    under: zebraTail([66, 304], [50, 350], [52, 390], 34),
    over: mohawk([[160, 112], [157, 150], [158, 200], [160, 250], [162, 282]], -1),
    stripes: [...legBands, ln([[150, 258], [270, 270]], 9), ln([[150, 282], [270, 294]], 9),
      ln([[86, 236], [76, 410]]), ln([[114, 236], [106, 410]]), ln([[142, 250], [136, 410]]), ln([[178, 300], [186, 330], [176, 410]]), ln([[214, 302], [222, 340], [210, 420]]),
      ln([[160, 60], [176, 110]], 7), ln([[186, 50], [196, 96]], 7)]
  },
  side: {
    under: zebraTail([48, 300], [26, 340], [30, 386], 36),
    over: mohawk([[170, 112], [164, 150], [166, 200], [175, 240], [181, 276]], -1),
    stripes: [...legBands, ln([[172, 236], [300, 244]], 9), ln([[176, 260], [300, 270]], 9),
      ln([[62, 248], [48, 330]]), ln([[92, 236], [80, 410]]), ln([[124, 236], [112, 410]]), ln([[154, 250], [144, 410]]), ln([[190, 286], [200, 330], [186, 410]]), ln([[226, 290], [236, 340], [222, 420]]),
      ln([[186, 72], [206, 124]], 7), ln([[210, 56], [226, 104]], 7), ln([[236, 50], [250, 96]], 7)]
  },
  qback: {
    over: [...mohawk([[248, 78], [232, 130], [218, 190], [210, 240], [204, 292]], -1, [6, 15]), ...zebraTail([76, 306], [58, 346], [60, 390], 36)],
    stripes: [...legBands, ln([[200, 262], [300, 270]], 9), ln([[200, 284], [300, 292]], 9),
      ln([[92, 296], [100, 420]]), ln([[124, 292], [130, 420]]), ln([[156, 296], [160, 420]]), ln([[190, 300], [192, 420]]), ln([[222, 300], [224, 420]]),
      ln([[200, 150], [290, 140]], 8), ln([[196, 180], [296, 170]], 8), ln([[200, 210], [300, 200]], 8)]
  },
  back: {
    over: [...mohawk([[182, 54], [182, 110], [182, 170], [181, 220], [180, 262]], 1, [5, 12]), ...mohawk([[182, 54], [182, 110], [182, 170], [181, 220], [180, 262]], -1, [5, 12]),
      ...zebraTail([182, 300], [182, 346], [182, 386], 34)],
    stripes: [...legBands, ln([[100, 290], [180, 260], [260, 290]]), ln([[100, 318], [180, 288], [260, 318]]), ln([[100, 346], [180, 316], [260, 346]]), ln([[100, 374], [180, 344], [260, 374]]),
      ln([[130, 196], [235, 196]], 9), ln([[130, 222], [235, 222]], 9), ln([[130, 248], [235, 248]], 9),
      ln([[110, 120], [255, 120]], 8), ln([[106, 150], [260, 150]], 8)]
  }
};

// Zapas nad głową na róg (ta sama ramka dla wszystkich ras, żeby kucyk nie zmieniał rozmiaru)
// gryf (wzór: Gallus) — ciało kuca Stabzora + dziób, czub z piór, szpony z przodu, lwie łapy z tyłu, skrzydła, ogon z pędzlem
const f2 = p => `${r1(p[0])},${r1(p[1])}`;
function plume(b, t, w = 18, curl = .18, open = false) { // pióro-liść od nasady b do czubka t, z jasnym końcem
  const ax = [t[0] - b[0], t[1] - b[1]], L = Math.hypot(...ax), n = [-ax[1] / L, ax[0] / L];
  const b1 = [b[0] + n[0] * w / 2, b[1] + n[1] * w / 2], b2 = [b[0] - n[0] * w / 2, b[1] - n[1] * w / 2];
  const c1 = [b1[0] + ax[0] * .55 + n[0] * w * (.35 + curl), b1[1] + ax[1] * .55 + n[1] * w * (.35 + curl)];
  const c2 = [b2[0] + ax[0] * .55 - n[0] * w * (.35 - curl), b2[1] + ax[1] * .55 - n[1] * w * (.35 - curl)];
  const d = `M${f2(b1)} Q${f2(c1)} ${f2(t)} Q${f2(c2)} ${f2(b2)}`;
  const q = (a, c, e, s) => [(1 - s) ** 2 * a[0] + 2 * (1 - s) * s * c[0] + s * s * e[0], (1 - s) ** 2 * a[1] + 2 * (1 - s) * s * c[1] + s * s * e[1]];
  const e1 = q(b1, c1, t, .7), e2 = q(t, c2, b2, .3);
  const tipD = `M${f2(e1)} Q${f2(t)} ${f2(t)} L${f2(e2)} Q${f2([(e1[0] + e2[0]) / 2 - ax[0] * .03, (e1[1] + e2[1]) / 2 - ax[1] * .03])} ${f2(e1)} Z`;
  return [{ c: "fl", d: d + " Z" }, { c: "st", d: tipD }, { c: "ln", d: open ? d : d + " Z", w: 4.4 }];
}
const plumes = (list, w, open) => list.flatMap(([b, t, ww = w, curl]) => plume(b, t, ww, curl, open));
function claw(b, t, w = 9, bend = .35) { // zakrzywiony szpon
  const ax = [t[0] - b[0], t[1] - b[1]], L = Math.hypot(...ax), n = [-ax[1] / L, ax[0] / L];
  const b1 = [b[0] + n[0] * w / 2, b[1] + n[1] * w / 2], b2 = [b[0] - n[0] * w / 2, b[1] - n[1] * w / 2];
  const c1 = [b1[0] + ax[0] * .5 + n[0] * L * bend, b1[1] + ax[1] * .5 + n[1] * L * bend];
  const c2 = [b2[0] + ax[0] * .6 + n[0] * L * bend * .6, b2[1] + ax[1] * .6 + n[1] * L * bend * .6];
  const d = `M${f2(b1)} Q${f2(c1)} ${f2(t)} Q${f2(c2)} ${f2(b2)} Z`;
  return [{ c: "st", d }, { c: "ln", d, w: 3.6 }];
}
const claws = list => list.flatMap(([b, t, w, bend]) => claw(b, t, w, bend));
function talonBand(x0, x1, y, n = 5, amp = 9) { // pióra kończą się ząbkami, niżej łuskowata stopa w kolorze szponów
  const pts = []; for (let i = 0; i <= 2 * n; i++) pts.push([x0 + (x1 - x0) * i / (2 * n), y + (i % 2 ? amp : 0)]);
  const zig = pts.map(f2).join(" L");
  return [{ c: "st", d: `M${zig} L${x1},640 L${x0},640 Z`, w: 0 }, { c: "ln", d: `M${zig}`, w: 3.6 },
    ...[1, 2].map(k => ({ c: "st-lines", d: `M${x0},${y + amp + 12 * k} L${x1},${y + amp + 12 * k + 2}`, w: 2.4 }))];
}
const toe = (x, y0, y1) => ({ c: "ln", d: `M${x},${y0} Q${x + 1.5},${(y0 + y1) / 2} ${x},${y1}`, w: 3.6 });
const beakSvg = (upper, lower, extra = []) => [{ c: "st", d: lower }, { c: "ln", d: lower, w: 4.4 }, { c: "st", d: upper }, { c: "ln", d: upper, w: 4.4 }, ...extra];
const GRIFFIN = {
  front: {
    under: [...plumes([[[150, 76], [116, 14]], [[218, 76], [252, 14]], [[166, 64], [150, -10]], [[202, 64], [218, -10]], [[184, 60], [184, -20], 24]], 22),
      ...edgePair(WING_EDGE_FRONT, 181).map(p => ({ ...p, t: `${p.t ?? ""} translate(181,300) scale(1.15) translate(-181,-300)`.trim() }))],
    over: [...beakSvg("M156,150 C162,134 206,134 212,150 C214,174 200,196 184,214 C168,196 154,174 156,150 Z",
      "M166,180 C176,192 192,192 202,180 C198,196 192,204 184,212 C176,204 170,196 166,180 Z",
      [{ c: "ln", d: "M170,150 q4,-3 8,0", w: 3.4 }, { c: "ln", d: "M190,150 q4,-3 8,0", w: 3.4 }]),
      ...claws([[[112, 560], [110, 578], 9, .15], [[133, 562], [133, 580], 9, .1], [[154, 560], [157, 578], 9, .15],
        [[208, 560], [205, 578], 9, .15], [[229, 562], [229, 580], 9, .1], [[250, 560], [253, 578], 9, .15]])],
    stripes: [...talonBand(96, 168, 528, 4), ...talonBand(192, 262, 528, 4), toe(122, 542, 566), toe(144, 542, 566), toe(218, 542, 566), toe(240, 542, 566)]
  },
  qfront: {
    under: [...plumes([[[190, 82], [116, 38]], [[182, 110], [98, 88]], [[176, 138], [94, 136]], [[172, 164], [106, 186], 20]], 26),
      ...zebraTail([66, 304], [50, 350], [52, 390], 32), ...claws([[[244, 530], [258, 544]], [[234, 534], [246, 548]]])],
    over: [...wingAt(186, 280, .86, 1.15, false, 6),
      ...beakSvg("M298,166 C322,158 352,170 364,194 C370,206 368,218 360,226 C356,216 348,210 336,210 L302,214 Q292,190 298,166 Z",
        "M302,212 L336,210 C334,222 322,230 304,230 Z", [{ c: "ln", d: "M314,180 q5,-3 9,1", w: 3.4 }]),
      ...claws([[[190, 550], [204, 568]], [[174, 555], [186, 572]], [[157, 557], [166, 574]]])],
    stripes: [...talonBand(122, 205, 524, 4), ...talonBand(206, 256, 504, 2, 8), toe(52, 538, 556), toe(74, 538, 556)]
  },
  side: {
    under: [...plumes([[[230, 70], [148, 28]], [[222, 96], [126, 68]], [[218, 120], [116, 112]], [[216, 142], [120, 152]], [[218, 162], [138, 190], 22]], 26),
      ...wingAt(194, 282, 1.15, 1.15, true), ...zebraTail([48, 300], [26, 340], [30, 386], 34),
      ...claws([[[264, 530], [280, 542]], [[256, 536], [270, 548]]])],
    over: [...wingAt(204, 292, 1.15, 1.15),
      ...beakSvg("M316,128 C346,124 378,140 390,166 C396,180 394,196 386,206 C382,196 374,190 362,190 L322,194 Q308,162 316,128 Z",
        "M322,192 L360,190 C356,202 342,210 324,212 Z", [{ c: "ln", d: "M334,146 q6,-3 10,1", w: 3.4 }]),
      ...claws([[[238, 552], [260, 566]], [[230, 559], [250, 572]], [[218, 562], [236, 576]]])],
    stripes: [...talonBand(150, 246, 528, 5), ...talonBand(240, 282, 508, 2, 8), toe(48, 546, 562), toe(68, 544, 560)]
  },
  qback: {
    under: [...plumes([[[236, 100], [180, 48]], [[220, 122], [146, 96]], [[208, 150], [134, 148]], [[206, 180], [138, 206]], [[214, 206], [160, 250], 22]], 26),
      ...beakSvg("M330,176 C350,178 366,190 372,206 C374,214 370,222 364,226 C360,218 352,214 342,214 Z", "M340,214 L362,216 C358,226 350,230 340,230 Z"),
      ...claws([[[274, 570], [292, 580]]])],
    over: [...wingAt(226, 309, 1.06, 1.15, false, -3), ...zebraTail([76, 306], [58, 346], [60, 390], 34),
],
    stripes: [...talonBand(198, 290, 546, 4), ...talonBand(176, 200, 528, 1, 7), toe(40, 554, 570), toe(62, 554, 570), toe(124, 566, 583), toe(148, 566, 583)]
  },
  back: {
    under: edgePair(WING_EDGE_BACK, 178).map(p => ({ ...p, t: `${p.t ?? ""} translate(178,290) scale(1.15) translate(-178,-290)`.trim() })),
    over: [...zebraTail([182, 300], [182, 346], [182, 386], 32),
      ...plumes([[[148, 74], [124, 168]], [[220, 74], [244, 168]], [[162, 66], [152, 192]], [[206, 66], [216, 192]], [[184, 62], [184, 204], 24]], 22, true)],
    stripes: [toe(117, 568, 585), toe(143, 568, 585), toe(227, 568, 585), toe(253, 568, 585)]
  }
};
const TOP = 80, PAD = 28; // zapas nad głową i po bokach (dziób gryfa wystaje poza szablon)

const RACE_TURN = {
  earth: {},
  unicorn: { add: UNICORN },
  pegGround: { add: PEGASUS },
  pegDash: { add: PEGASUS },
  pegEnclave: { add: PEGASUS },
  alicornUnity: { add: ALICORN },
  alicornPost: { add: ALICORN },
  alicornGen2: { add: ALICORN },
  griffin: { add: GRIFFIN },
  zebra: { add: ZEBRA },
  bat: { add: BAT },
  changeling: { add: CHANGELING },
  donkey: { add: DONKEY },
  crystal: { add: CRYSTAL },
  crystalUnicorn: { add: mergeAdd(CRYSTAL, UNICORN) },
  crystalPegasus: { add: mergeAdd(CRYSTAL, PEGASUS) }
};

export const hasRaceArt = key => key in RACE_TURN;

const pathsSvg = ps => ps.map(p => `<path class="${p.c}" d="${p.d}"${p.t ? ` transform="${p.t}"` : ""}${p.w ? ` stroke-width="${p.w}"` : ""}/>`).join("");


export function viewSvg(view, mirror, race = {}) {
  const v = TURN_VIEWS[view], add = race.add?.[view];
  let body = `<g transform="${v.tf}">${pathsSvg(v.ps)}</g>`;
  if (add?.stripes?.length) { // paski po każdym wypełnieniu, przycięte do niego — kolejne kształty i obrysy kryją je jak trzeba
    const lines = add.stripes.map(s => `<path class="${s.c ?? "st-lines"}" d="${s.d}" stroke-width="${s.w}"/>`).join("");
    body = v.ps.map((p, i) => {
      const one = pathsSvg([p]);
      if (p.c !== "fl" && p.c !== "far") return `<g transform="${v.tf}">${one}</g>`;
      const id = `foe-rt-${view}-${i}`;
      return `<g transform="${v.tf}">${one}</g><clipPath id="${id}"><path d="${p.d}" transform="${v.tf}${p.t ? " " + p.t : ""}"/></clipPath>`
        + `<g clip-path="url(#${id})">${lines}</g>`;
    }).join("");
  }
  const flip = mirror ? ` transform="translate(${TURN_BOX.w},0) scale(-1,1)"` : "";
  return `<g${flip}>${pathsSvg(add?.under ?? [])}${body}${pathsSvg(add?.over ?? [])}</g>`;
}

export function raceTurnHTML(key, angle = 2) {
  if (!hasRaceArt(key)) return "";
  const race = RACE_TURN[key];
  const views = ANGLES.map(([v, m], i) => `<g class="rt-view" data-i="${i}"${i === angle ? "" : " hidden"}>${viewSvg(v, m, race)}</g>`).join("");
  return `<figure class="cr-race-turn" data-angle="${angle}" tabindex="0" title="${t("Drag or use the arrows to turn")}">
    <svg viewBox="${-PAD} ${-TOP} ${TURN_BOX.w + 2 * PAD} ${TURN_BOX.h + TOP}" role="img">${views}</svg>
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
    // <g> w SVG nie ma właściwości .hidden (tylko HTMLElement) — trzeba ustawić sam atrybut
    for (const g of fig.querySelectorAll(".rt-view")) g.toggleAttribute("hidden", Number(g.dataset.i) !== i);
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

/** Jedna nieruchoma poza (wydruk karty): pełne <svg> albo "" dla rasy bez rysunku. Kąt jak w obrocie (2 = bok). */
export function raceStillSvg(key, angle = 2) {
  if (!hasRaceArt(key)) return "";
  const [v, m] = ANGLES[((angle % 8) + 8) % 8];
  return `<svg viewBox="${-PAD} ${-TOP} ${TURN_BOX.w + 2 * PAD} ${TURN_BOX.h + TOP}" role="img">${viewSvg(v, m, RACE_TURN[key])}</svg>`;
}
