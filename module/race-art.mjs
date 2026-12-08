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

const RACE_TURN = {
  earth: {}
};

export const hasRaceArt = key => key in RACE_TURN;

function viewSvg(view, mirror) {
  const v = TURN_VIEWS[view];
  const ps = v.ps.map(p => `<path class="${p.c}" d="${p.d}"${p.t ? ` transform="${p.t}"` : ""}${p.w ? ` stroke-width="${p.w}"` : ""}/>`).join("");
  const flip = mirror ? `translate(${TURN_BOX.w},0) scale(-1,1) ` : "";
  return `<g transform="${flip}${v.tf}">${ps}</g>`;
}

export function raceTurnHTML(key, angle = 2) {
  if (!hasRaceArt(key)) return "";
  const views = ANGLES.map(([v, m], i) => `<g class="rt-view" data-i="${i}"${i === angle ? "" : " hidden"}>${viewSvg(v, m)}</g>`).join("");
  return `<figure class="cr-race-turn" data-angle="${angle}" tabindex="0" title="${t("Drag or use the arrows to turn")}">
    <svg viewBox="0 0 ${TURN_BOX.w} ${TURN_BOX.h}" role="img">${views}</svg>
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
