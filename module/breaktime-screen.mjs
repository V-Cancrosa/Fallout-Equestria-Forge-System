/**
 * Ekran przerwy jak ekran ładowania w grach Fallout (Wanderer's Almanac — nasz wygląd): gdy moduł Break Time
 * ogłasza przerwę, cały ekran zasłania obraz z podpisem, a na dole idą porady z podręcznika 1.22 (ze stronami)
 * i pasek „ładowania”. Okno Break Time (kto wrócił, przyciski) zostaje na wierzchu, w prawym górnym rogu.
 * Obrazy: assets/breaktime/1.webp … 5.webp (docelowo grafiki u/ViThePegasi, gdy będzie zgoda) — do tego czasu
 * zastępcze rysunki w stylu PipBucka. Gracz może ekran schować (×) i wrócić do mapy.
 */
import { t, N_ } from "./i18n.mjs";
import { almanacOn } from "./almanac.mjs";

const F = "foe-rpg";
const ROTATE_MS = 12000;
const esc = s => foundry.utils.escapeHTML(String(s ?? ""));

/** Porady z podręcznika 1.22 (strony w nawiasie). */
export const BREAK_TIPS = [
  N_("A lower initiative acts first. After the d100 roll you may add or subtract a quarter of your AGI threshold (p. 436)."),
  N_("A ranged shot at 5 ft or less is 1 MFD step harder — shotguns and automatic weapons take no penalty (p. 448)."),
  N_("A crippled location gives a penalty to every roll that uses it; a crippled leg slows you down (p. 16)."),
  N_("A Luck card can reroll a test, improve the story or be given to another player (p. 53)."),
  N_("Rads above 200 bring radiation sickness: penalties to END, AGI and STR (p. 483)."),
  N_("Ponies need two hours lying down every 48 hours; without sleep INT and END drop (pp. 479–480)."),
  N_("A day without a full meal: −1 to a random attribute until you eat (p. 477)."),
  N_("Every 6 hours without water brings dehydration a stage closer (p. 478, Table XXXIII)."),
  N_("Aimed shots in S.A.T.S. cost AP but let you pick the hit location (p. 449)."),
  N_("Overglow lets a unicorn cast beyond their strain — at the cost of burnout (ch. 5)."),
  N_("Healing potions work best within the golden hour after the wound (p. 181)."),
  N_("Sneaking: every started 10 lb over 50 lb carried is −5 to the roll (p. 438)."),
  N_("Gems feed cyberlimbs and implants like food feeds ponies (pp. 105, 178).")
];

/** Obrazy: plik od artysty albo zastępczy rysunek (motyw, podpis, cytat). */
export const BREAK_SLIDES = [
  { file: "1.webp", motif: "fire", name: N_("By the campfire"), quote: N_("The wasteland can wait five minutes. The fire can't.") },
  { file: "2.webp", motif: "stable", name: N_("Stable door"), quote: N_("Every Stable door opens one day. Not during the break, though.") },
  { file: "3.webp", motif: "radio", name: N_("DJ Pon3 on air"), quote: N_("Stay tuned, wastelanders — we'll be right back after this.") },
  { file: "4.webp", motif: "canteen", name: N_("Water break"), quote: N_("Drink while you can. The next river may glow.") },
  { file: "5.webp", motif: "map", name: N_("Planning the road"), quote: N_("Plot the route now; the raiders won't wait for the second half.") }
];

/** Zastępczy rysunek (SVG, w kolorze PipBucka). */
function placeholderArt(motif) {
  const g = {
    fire: `<path d="M500 470 C430 400 470 330 500 270 C520 330 580 360 545 440 C590 410 600 360 590 330 C650 400 620 470 560 490Z" fill="currentColor" opacity=".9"/>
      <path d="M380 500 L620 470 M380 470 L620 500" stroke="currentColor" stroke-width="16" stroke-linecap="round"/>`,
    stable: `<circle cx="500" cy="380" r="150" fill="none" stroke="currentColor" stroke-width="14"/><circle cx="500" cy="380" r="95" fill="none" stroke="currentColor" stroke-width="10"/>
      ${Array.from({ length: 12 }, (_, i) => { return `<rect x="488" y="210" width="24" height="34" fill="currentColor" transform="rotate(${i * 30} 500 380)"/>`; }).join("")}
      <path d="M500 330 v100 M450 380 h100" stroke="currentColor" stroke-width="12"/>`,
    radio: `<rect x="360" y="300" width="280" height="180" rx="16" fill="none" stroke="currentColor" stroke-width="12"/><circle cx="440" cy="390" r="48" fill="none" stroke="currentColor" stroke-width="10"/>
      <path d="M520 350 h80 M520 390 h80 M520 430 h60 M430 300 L520 220" stroke="currentColor" stroke-width="10" stroke-linecap="round"/>`,
    canteen: `<rect x="420" y="270" width="160" height="230" rx="70" fill="none" stroke="currentColor" stroke-width="14"/><rect x="475" y="230" width="50" height="44" fill="currentColor"/>
      <path d="M440 400 h120" stroke="currentColor" stroke-width="10" opacity=".7"/>`,
    map: `<path d="M330 280 L430 250 L560 290 L670 260 L670 480 L560 510 L430 470 L330 500Z" fill="none" stroke="currentColor" stroke-width="12" stroke-linejoin="round"/>
      <path d="M430 250 V470 M560 290 V510" stroke="currentColor" stroke-width="8" opacity=".6"/><path d="M380 430 Q450 360 500 400 T620 330" fill="none" stroke="currentColor" stroke-width="8" stroke-dasharray="14 10"/>`
  }[motif] ?? "";
  return `<svg class="fb-ph" viewBox="0 0 1000 700" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
    <defs><radialGradient id="fbg" cx="50%" cy="55%" r="60%"><stop offset="0" stop-color="currentColor" stop-opacity=".18"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></radialGradient></defs>
    <rect width="1000" height="700" fill="url(#fbg)"/>${g}</svg>`;
}

const onBreak = () => { try { return !!game.modules.get("breaktime")?.active && !!game.settings.get("breaktime", "paused"); } catch { return false; } };

let el = null, timer = null, i = 0, hidden = false;

export function slideHtml(k) {
  const s = BREAK_SLIDES[k % BREAK_SLIDES.length];
  const tip = BREAK_TIPS[Math.floor(Math.random() * BREAK_TIPS.length)];
  return `<div class="fb-art" data-motif="${s.motif}">
      <img src="systems/${F}/assets/breaktime/${s.file}" alt="" onerror="this.remove()">${placeholderArt(s.motif)}</div>
    <div class="fb-cap"><div class="fb-name">${esc(t(s.name))}</div><div class="fb-quote">${esc(t(s.quote))}</div></div>
    <div class="fb-dots">${BREAK_SLIDES.map((_, n) => `<i class="${n === k % BREAK_SLIDES.length ? "on" : ""}"></i>`).join("")}</div>
    <div class="fb-bottom"><p class="fb-tip"><b>${esc(t("TIP:"))}</b> ${esc(t(tip))}</p><div class="fb-bar"><i></i></div></div>`;
}

function show() {
  if (hidden) return;
  if (!el) {
    el = document.createElement("div");
    el.id = "foe-break";
    el.innerHTML = `<div class="fb-top"><span>${esc(t("BREAK"))}</span><a class="fb-hide" title="${esc(t("Hide the break screen (only for you)"))}"><i class="fa-solid fa-xmark"></i></a></div>
      <div class="fb-slide"></div><div class="fb-crt"></div>`;
    el.querySelector(".fb-hide").addEventListener("click", ev => { ev.preventDefault(); hidden = true; hide(); });
    document.body.append(el);
  }
  const next = () => { el.querySelector(".fb-slide").innerHTML = slideHtml(i++); };
  next();
  clearInterval(timer);
  timer = setInterval(next, ROTATE_MS);
  document.body.classList.add("foe-break");
}

function hide() {
  clearInterval(timer); timer = null;
  el?.remove(); el = null;
  document.body.classList.remove("foe-break");
}

function sync() {
  if (almanacOn() && onBreak()) show();
  else { hidden = false; hide(); }
}

export function registerBreakScreen() {
  const changed = s => { if (s?.key === "breaktime.paused") setTimeout(sync, 50); };
  Hooks.on("createSetting", changed);
  Hooks.on("updateSetting", changed);
  Hooks.once("ready", () => setTimeout(sync, 800));
}
