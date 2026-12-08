/**
 * Przerwa — własna przerwa systemu, z modułem Break Time albo bez niego.
 *
 * MG ogłasza przerwę przyciskiem w narzędziach sceny (albo na pasku trybu telefonu): gra się pauzuje, a wszystkim
 * pokazuje się ekran jak ekran ładowania w grach Fallout — obraz z podpisem, porady z podręcznika 1.22 (ze stronami),
 * lista „kto wrócił” z przyciskiem „Wracam” i licznik czasu (opcjonalny; po czasie tylko napis „czas minął”, przerwę
 * kończy MG). Bez Wanderer's Almanac ekran ma prostszy, ciemny wygląd (bez PipBucka).
 *
 * Gdy moduł Break Time jest włączony, stan przerwy jest JEGO (ustawienia breaktime.paused / break / start /
 * remaining): jego przerwa też włącza nasz ekran, nasze przyciski wołają jego funkcje, a jego okienko się chowa.
 * Bez modułu stan trzyma ustawienie świata foe-rpg.foeBreak; gracze zgłaszają powrót kanałem systemu do MG.
 *
 * Obrazy: assets/breaktime/1.webp … 5.webp (docelowo grafiki u/ViThePegasi, gdy będzie zgoda) — do tego czasu
 * zastępcze rysunki. MG może dodać własne tapety (break-walls.mjs): pełny ekran, okienko „kto wrócił” w miejscu
 * wybranym dla każdej tapety i w jej kolorze. Gracz może ekran schować (×) i wrócić do mapy.
 */
import { t, N_ } from "./i18n.mjs";
import { almanacOn } from "./almanac.mjs";
import { breakView, fmtClock } from "./break-data.mjs";
import { radioSlides } from "./radio.mjs";
import { wallSlides, breakWallMode, registerBreakWalls } from "./break-walls.mjs";
import { mixSlides, containRect, panelPlace, REF } from "./break-walls-data.mjs";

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

/** Obrazy: plik od artysty albo zastępczy rysunek (motyw, podpis, cytat). Slajd radia — z ustawień (radio.mjs). */
export const BREAK_SLIDES = [
  { file: "1.webp", motif: "fire", name: N_("By the campfire"), quote: N_("The wasteland can wait five minutes. The fire can't.") },
  { file: "2.webp", motif: "stable", name: N_("Stable door"), quote: N_("Every Stable door opens one day. Not during the break, though.") },
  { file: "3.webp", motif: "radio", name: N_("DJ Pon3 on air"), quote: N_("Stay tuned, wastelanders — we'll be right back after this.") },
  { file: "4.webp", motif: "canteen", name: N_("Water break"), quote: N_("Drink while you can. The next river may glow.") },
  { file: "5.webp", motif: "map", name: N_("Planning the road"), quote: N_("Plot the route now; the raiders won't wait for the second half.") }
];

/**
 * Slajdy tej przerwy: w miejscu DJ Pon3 — ten, kto nadaje w tym świecie (sama DJ Pon3, własny radiowiec albo oboje),
 * a do tego tapety MG wg trybu (same tapety, tapety i radio, tapety między wbudowanymi obrazami).
 */
export function breakSlides() {
  let radio = [], walls = [];
  try { radio = radioSlides(); } catch { /* ustawienia jeszcze niezarejestrowane */ }
  const base = radio.length ? BREAK_SLIDES.flatMap(s => (s.motif === "radio" ? radio : [s])) : BREAK_SLIDES;
  try { walls = wallSlides(); } catch { /* j.w. */ }
  return mixSlides(base, walls, breakWallMode());
}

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

const SOCKET = `system.${F}`;
const BT = "breaktime";
const btActive = () => !!game.modules?.get(BT)?.active && !!globalThis.game?.BreakTime;
const btGet = key => { try { return game.settings.get(BT, key); } catch { return undefined; } };
const own = () => { try { return game.settings.get(F, "foeBreak") ?? {}; } catch { return {}; } };

/** Stan przerwy: { on, start, until, back: Set(userId) } — z modułu Break Time albo nasz. */
export function breakState() {
  if (btActive()) {
    const back = new Set(Object.entries(btGet("break") ?? {}).filter(([, v]) => v === "back").map(([k]) => k));
    const rem = btGet("remaining");
    return { on: !!btGet("paused"), start: Number(btGet("start")) || null, until: rem ? new Date(rem).getTime() : null, back, module: true };
  }
  const b = own();
  return { on: !!b.on, start: b.start ?? null, until: b.until ?? null, back: new Set(b.back ?? []), module: false };
}
export const isOnBreak = () => breakState().on;

async function saveOwn(patch) { await game.settings.set(F, "foeBreak", { ...own(), ...patch }); }
const pauseGame = on => { try { game.togglePause(on, { broadcast: true }); } catch { game.togglePause(on, true); } };

/** MG: początek przerwy (minuty — null bez licznika). */
export async function startBreak(minutes = null) {
  if (!game.user.isGM) return;
  const until = minutes ? Date.now() + minutes * 60000 : null;
  if (btActive()) {
    await game.BreakTime.startBreak();
    await game.settings.set(BT, "remaining", until ? new Date(until) : null);
  } else await saveOwn({ on: true, start: Date.now(), until, back: [] });
  pauseGame(true);
}
/** MG: koniec przerwy (gra rusza dalej). */
export async function endBreak() {
  if (!game.user.isGM) return;
  if (btActive()) await game.BreakTime.endBreak();
  else await saveOwn({ on: false, until: null, back: [] });
  pauseGame(false);
}
/** MG: przedłużenie o minuty (od teraz, gdy czas już minął albo licznika nie było). */
export async function extendBreak(minutes = 5) {
  if (!game.user.isGM) return;
  const st = breakState();
  const until = Math.max(st.until ?? 0, Date.now()) + minutes * 60000;
  if (btActive()) await game.settings.set(BT, "remaining", new Date(until));
  else await saveOwn({ until });
}
/** Gracz: „Wracam” (MG zapisuje). */
export function markBack() {
  if (btActive()) return game.BreakTime.emit("changeReturned", { state: "back" });
  if (game.user.isGM) return gmMarkBack(game.user.id);
  game.socket.emit(SOCKET, { kind: "break-back", user: game.user.id });
}
async function gmMarkBack(userId) {
  if (!game.users.activeGM?.isSelf) return;
  const b = own();
  if (!b.on || (b.back ?? []).includes(userId)) return;
  await saveOwn({ back: [...(b.back ?? []), userId] });
}

/** MG: okno początku przerwy — ile minut. */
export async function breakDialog() {
  if (!game.user.isGM) return null;
  if (isOnBreak()) return endBreak();
  const pick = await foundry.applications.api.DialogV2.wait({
    window: { title: t("Break"), icon: "fa-solid fa-mug-hot" }, position: { width: 420 }, rejectClose: false,
    content: `<p>${esc(t("Start a break? The game pauses and everyone sees the break screen with an “I'm back” button."))}</p>`,
    buttons: [5, 10, 15].map((m, i) => ({ action: String(m), label: t("{n} min", { n: m }), default: i === 1 }))
      .concat([{ action: "none", label: t("No timer") }])
  });
  if (!pick) return null;
  return startBreak(pick === "none" ? null : Number(pick));
}

let el = null, timer = null, clock = null, i = 0, hidden = false, warnedUp = false;

export function slideHtml(k, slides = breakSlides()) {
  const s = slides[k % slides.length];
  const tip = BREAK_TIPS[Math.floor(Math.random() * BREAK_TIPS.length)];
  const dots = `<div class="fb-dots">${slides.map((_, n) => `<i class="${n === k % slides.length ? "on" : ""}"></i>`).join("")}</div>`;
  const bottom = `<div class="fb-bottom"><p class="fb-tip"><b>${esc(t("TIP:"))}</b> ${esc(t(tip))}</p><div class="fb-bar"><i></i></div></div>`;
  if (s.wall) return `<div class="fb-wall"><img class="fb-wall-blur" src="${esc(s.src)}" alt=""><img class="fb-wall-img" src="${esc(s.src)}" alt=""></div>${dots}${bottom}`;
  const src = s.src || `systems/${F}/assets/breaktime/${s.file}`;
  return `<div class="fb-art" data-motif="${s.motif}">
      <img src="${esc(src)}" alt="" onerror="this.remove()">${placeholderArt(s.motif)}</div>
    <div class="fb-cap"><div class="fb-name">${esc(t(s.name, s.nameData))}</div><div class="fb-quote">${esc(s.raw ? s.quote : t(s.quote))}</div></div>
    ${dots}${bottom}`;
}

/** Tapeta: kolor okienka i jego miejsce (środek w punkcie x/y% obrazu, całe na ekranie). Inne slajdy — jak dawniej. */
let wall = null;
function applyWall(s) {
  wall = s?.wall ? s : null;
  el.classList.toggle("wall", !!wall);
  const tint = wall?.tint;
  for (const [k, v] of Object.entries({ "--pip": tint, "--pip-bright": tint && `color-mix(in srgb, ${tint} 65%, white)`,
    "--pip-mid": tint && `color-mix(in srgb, ${tint} 75%, black)`, "--pip-dim": tint && `color-mix(in srgb, ${tint} 45%, black)`,
    "--pip-glow": tint && `color-mix(in srgb, ${tint} 50%, transparent)` })) {
    if (v) el.style.setProperty(k, v); else el.style.removeProperty(k);
  }
  const img = el.querySelector(".fb-wall-img");
  if (img && !img.complete) img.addEventListener("load", placePanel, { once: true });
  placePanel();
}
function placePanel() {
  const p = el?.querySelector(".fb-panel");
  if (!p) return;
  const img = el.querySelector(".fb-wall-img");
  if (!wall || !img || window.innerWidth <= 760) { p.style.left = p.style.top = p.style.right = p.style.transform = ""; return; }
  const area = img.parentElement.getBoundingClientRect();
  const rect = containRect(img.naturalWidth || 16, img.naturalHeight || 9, area.width, area.height);
  // okienko rośnie i maleje z obrazem (jak na ekranie 1920×1080), żeby zajmowało ten sam kawałek tapety
  const k = Math.min(1.4, Math.max(0.72, rect.h / (REF.h - REF.bar)));
  const pos = panelPlace(wall, rect, p.offsetWidth * k, p.offsetHeight * k, area.width, area.height);
  p.style.transform = k === 1 ? "" : `scale(${k.toFixed(3)})`;
  p.style.right = "auto";
  p.style.left = `${pos.left}px`;
  p.style.top = `${pos.top}px`;
}

/** Panel: licznik, kto wrócił, przyciski. */
function panelHtml() {
  const st = breakState();
  const players = game.users.filter(u => u.active && !u.isGM).map(u => ({ id: u.id, name: u.name }));
  const v = breakView({ ...st, now: Date.now(), players, me: game.user.id, gm: game.user.isGM });
  const rows = v.players.map(p => `<li class="${p.back ? "back" : "away"}"><i class="fa-solid ${p.back ? "fa-check" : "fa-mug-hot"}"></i> ${esc(p.name)}</li>`).join("")
    || `<li class="none">${esc(t("No players logged in."))}</li>`;
  const clockTxt = v.left === null ? t("break: {t}", { t: fmtClock(v.elapsed) }) : v.over ? t("TIME'S UP") : t("back in {t}", { t: fmtClock(v.left) });
  const head = `<div class="fb-phead"><span>${esc(t("BREAK"))}</span><a data-fb="hide" title="${esc(t("Hide the break screen (only for you)"))}"><i class="fa-solid fa-xmark"></i></a></div>`;
  const gm = game.user.isGM ? `<div class="fb-gm">
      <button type="button" data-fb="extend" title="${esc(t("Five more minutes"))}">+5 min</button>
      <button type="button" data-fb="end" class="fb-end"><i class="fa-solid fa-play"></i> ${esc(t("End the break"))}</button></div>` : "";
  const me = !game.user.isGM && !v.meBack ? `<button type="button" data-fb="back" class="fb-back"><i class="fa-solid fa-check"></i> ${esc(t("I'm back"))}</button>` : "";
  return `${head}<div class="fb-clock ${v.over ? "over" : ""}">${esc(clockTxt)}</div>
    <div class="fb-who"><div class="fb-who-h">${esc(t("WHO'S BACK"))} <span>${v.backCount}/${v.players.length}</span></div><ul>${rows}</ul></div>
    ${me}${gm}`;
}

function refreshPanel() {
  const p = el?.querySelector(".fb-panel");
  if (p) { const h = p.offsetHeight; p.innerHTML = panelHtml(); if (wall && p.offsetHeight !== h) placePanel(); }
  const st = breakState();
  if (game.user.isGM && st.until && Date.now() >= st.until && !warnedUp) { warnedUp = true; ui.notifications.info(t("Break: time's up — end the break when everyone is back.")); }
  if (st.until && Date.now() < st.until) warnedUp = false;
}

function show() {
  if (hidden) return;
  if (!el) {
    el = document.createElement("div");
    el.id = "foe-break";
    el.innerHTML = `<div class="fb-top"><span>${esc(t("BREAK"))}</span><a class="fb-hide" title="${esc(t("Hide the break screen (only for you)"))}"><i class="fa-solid fa-xmark"></i></a></div>
      <div class="fb-slide"></div><div class="fb-panel"></div><div class="fb-crt"></div>`;
    el.querySelector(".fb-hide").addEventListener("click", ev => { ev.preventDefault(); hidden = true; hide(); });
    el.addEventListener("click", ev => {
      const b = ev.target.closest("[data-fb]");
      if (!b) return;
      ev.preventDefault();
      if (b.dataset.fb === "hide") { hidden = true; hide(); }
      else if (b.dataset.fb === "back") markBack();
      else if (b.dataset.fb === "end") endBreak();
      else if (b.dataset.fb === "extend") extendBreak(5);
    });
    document.body.append(el);
    const next = () => {
      const slides = breakSlides(), k = i++;
      el.querySelector(".fb-slide").innerHTML = slideHtml(k, slides);
      applyWall(slides[k % slides.length]);
    };
    next();
    window.addEventListener("resize", placePanel);
    timer = setInterval(next, ROTATE_MS);
    clock = setInterval(refreshPanel, 1000);
  }
  el.classList.toggle("plain", !almanacOn());
  refreshPanel();
  document.body.classList.add("foe-break");
}

function hide() {
  clearInterval(timer); clearInterval(clock); timer = clock = null; wall = null;
  window.removeEventListener("resize", placePanel);
  el?.remove(); el = null;
  document.body.classList.remove("foe-break");
}

function sync() {
  if (isOnBreak()) show();
  else { hidden = false; warnedUp = false; hide(); }
  try { ui.pause?.render?.(); } catch { /* bez ekranu pauzy */ }
}

export function registerBreakScreen() {
  // nowe tapety albo tryb w trakcie przerwy — od następnego slajdu (bez przerysowania ekranu)
  registerBreakWalls(() => {});
  game.settings.register(F, "foeBreak", { scope: "world", config: false, type: Object, default: { on: false, start: null, until: null, back: [] }, onChange: () => setTimeout(sync, 50) });
  const changed = s => { if (String(s?.key ?? "").startsWith(`${BT}.`)) setTimeout(sync, 50); };
  Hooks.on("createSetting", changed);
  Hooks.on("updateSetting", changed);
  Hooks.on("userConnected", () => { if (el) refreshPanel(); });
  Hooks.on("getSceneControlButtons", controls => {
    if (!game.user?.isGM) return;
    const legacy = Array.isArray(controls);
    const tool = { name: "foeBreak", title: t("Break (pauses the game)"), icon: "fa-solid fa-mug-hot", button: true, visible: true, order: 99,
      ...(legacy ? { onClick: () => breakDialog() } : { onChange: () => breakDialog() }) };
    const tokens = legacy ? controls.find(c => c.name === "token") : controls.tokens;
    if (!tokens) return;
    if (Array.isArray(tokens.tools)) tokens.tools.push(tool); else tokens.tools.foeBreak = tool;
  });
  Hooks.once("ready", () => {
    game.socket?.on?.(SOCKET, p => { if (p?.kind === "break-back" && game.user.isGM) gmMarkBack(p.user); });
    setTimeout(sync, 800);
  });
}
