/**
 * Obudowa PipBucka zamiast zwykłego okna karty (tylko z założonym PipBuckiem) — wersja 2.0: kanciasta bryła z dużym
 * ekranem, mosiężne zaokrąglone okucia z gwiazdkami na rogach, u góry holotaśma (podpis: bieżąca zakładka; wsuwa się
 * przy włączeniu, przy zmianie zakładki wyskakuje i wraca z nowym podpisem) i skrzydlata listwa z trzema kryształami
 * S.A.T.S. (gasną, gdy ubywa punktów SATS). Panel boczny: dwie tarcze — RADS (rady) i TAINT (skażenie, fioletowa),
 * tabliczka Pip-Buck z modelem, rurka Strain i kompas. Druga strona: bęben szczęścia (dwa bębny jak w jednorękim
 * bandycie — kręcą się, gdy ubywa kart szczęścia albo na czacie padnie krytyk tej postaci), pokrętła BARWA i EFEKT
 * oraz szczelina na holotaśmy. Pod ekranem listwa z okrągłymi przyciskami zakładek (aktywny świeci bursztynowo,
 * przy przełączeniu błyska). Czerwony POWER zamyka kartę. Lewe albo prawe kopyto — ustawienie gracza („pipbuckHand”).
 * Rysunek własny (wektory i CSS) według dwóch szkiców PipBucka od użytkownika. Kliknięcie w tarczę RADS, kryształy
 * albo rurkę Strain otwiera okienko do zmiany wartości; tarcza TAINT przełącza na zakładkę z suwakiem skażenia.
 */
import { almanacOn } from "./almanac.mjs";
import { t } from "./i18n.mjs";
import { devices } from "./skins.mjs";
import { taintOf, TAINT_MAX } from "./taint-data.mjs";

const F = "foe-rpg";
const esc = s => foundry.utils.escapeHTML(String(s ?? ""));

/** Model z nazwy przedmiotu: „PipBuck 3000” → „3000”, „PipBuck (Golden)” → „Golden”. */
export function pipbuckModel(name) {
  const s = String(name ?? "");
  return s.match(/\b(2000|3000|4000)\b/)?.[1] ?? s.match(/\b(Alpha|Delta|Golden|Velvet)\b/i)?.[1] ?? "3000";
}

/** Kąt igły tarczy RAD (stopnie od lewej poziomej): 0 radów — 0°, 1000 i więcej — 180°. */
export function radNeedle(rads, max = 1000) {
  const m = Number(max) > 0 ? Number(max) : 1000;
  return Math.max(0, Math.min(1, (Number(rads) || 0) / m)) * 180;
}

/** Tarcze mają łuk 240° (od −120° do +120° od pionu); kąt igły dla wartości v z max. */
export const SWEEP = 240;
export function gaugeAngle(v, max) {
  const m = Number(max) > 0 ? Number(max) : 1;
  return Math.round((Math.max(0, Math.min(1, (Number(v) || 0) / m)) * SWEEP - SWEEP / 2) * 10) / 10;
}

const pt = (deg, r) => { const a = (deg - 90) * Math.PI / 180; return [(50 + Math.cos(a) * r).toFixed(1), (50 + Math.sin(a) * r).toFixed(1)]; };
const arc = (d0, d1, r) => { const [x0, y0] = pt(d0, r), [x1, y1] = pt(d1, r); return `M${x0} ${y0} A${r} ${r} 0 ${d1 - d0 > 180 ? 1 : 0} 1 ${x1} ${y1}`; };

/**
 * Okrągła tarcza: kind "rads" (kremowa, łuk zielony → czerwony, podziałka 0 / 5 / 10 ×100) albo "taint"
 * (ciemna, fioletowy łuk, romby i kreski jak suwak skażenia). Igła obraca się według --a (CSS).
 */
function gauge(kind, value, max) {
  const n = kind === "taint" ? TAINT_MAX : 10;
  const ticks = Array.from({ length: n + 1 }, (_, i) => {
    const d = -SWEEP / 2 + SWEEP * i / n;
    if (kind === "taint" && i % 2 === 0) { const [x, y] = pt(d, 31); return `<rect x="${(x - 2.2).toFixed(1)}" y="${(y - 2.2).toFixed(1)}" width="4.4" height="4.4" transform="rotate(45 ${x} ${y})" class="pb-g-dia"/>`; }
    const [x1, y1] = pt(d, 29), [x2, y2] = pt(d, i % 5 === 0 ? 35 : 33);
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="pb-g-tick"/>`;
  }).join("");
  const nums = kind === "rads" ? [0, 5, 10].map((v, i) => { const [x, y] = pt(-SWEEP / 2 + SWEEP * i / 2, 22); return `<text x="${x}" y="${y}" class="pb-g-num">${v}</text>`; }).join("") : "";
  const zones = kind === "rads"
    ? `<path d="${arc(-120, -20, 38)}" class="pb-g-z1"/><path d="${arc(-20, 60, 38)}" class="pb-g-z2"/><path d="${arc(60, 120, 38)}" class="pb-g-z3"/>`
    : `<path d="${arc(-120, 120, 38)}" class="pb-g-zt"/>`;
  return `<svg class="pb-gauge pb-gauge-${kind}" viewBox="0 0 100 100" aria-hidden="true">
  <circle cx="50" cy="50" r="48" class="pb-g-rim"/><circle cx="50" cy="50" r="42" class="pb-g-face"/>${zones}${ticks}${nums}
  <text x="50" y="82" class="pb-g-lbl">${kind === "rads" ? "RADS" : "TAINT"}</text>
  <g class="pb-g-needle" style="--a: ${gaugeAngle(value, max)}deg"><path d="M50 52 L48.6 50 L50 15 L51.4 50 Z"/></g><circle cx="50" cy="50" r="4" class="pb-g-hub"/>
  <path d="M14 34 A40 40 0 0 1 50 10" class="pb-g-glare"/>
</svg>`;
}

/** Kompas (ozdoba; igła lekko się kołysze). */
const COMPASS = `<svg class="pb-compass" viewBox="0 0 100 100" aria-hidden="true">
  ${Array.from({ length: 8 }, (_, i) => { const [x, y] = pt(i * 45, 47), [a, b] = pt(i * 45 - 9, 40), [c, d] = pt(i * 45 + 9, 40); return `<path d="M${x} ${y} L${a} ${b} L${c} ${d} Z" class="pb-c-spike"/>`; }).join("")}
  <circle cx="50" cy="50" r="40" class="pb-c-rim"/><circle cx="50" cy="50" r="34" class="pb-c-face"/>
  ${Array.from({ length: 16 }, (_, i) => { const [x1, y1] = pt(i * 22.5, 30), [x2, y2] = pt(i * 22.5, i % 4 ? 33 : 34); return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="pb-c-tick"/>`; }).join("")}
  ${[["N", 0], ["E", 90], ["S", 180], ["W", 270]].map(([l, d]) => { const [x, y] = pt(d, 24); return `<text x="${x}" y="${y}" class="pb-c-l">${l}</text>`; }).join("")}
  <g class="pb-c-needle"><path d="M50 50 L45 50 L50 22 Z" class="pb-c-n1"/><path d="M50 50 L55 50 L50 22 Z" class="pb-c-n2"/><path d="M45 50 L50 78 L55 50 Z" class="pb-c-s"/></g>
  <circle cx="50" cy="50" r="3.5" class="pb-c-hub"/>
</svg>`;

/** Pokrętło radia: karbowany obwód i znacznik. */
const KNOB = `<svg class="pb-knob" viewBox="0 0 100 100" aria-hidden="true">
  <circle cx="50" cy="50" r="44" class="pb-k-base"/>
  ${Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2; return `<line x1="${(50 + Math.cos(a) * 34).toFixed(1)}" y1="${(50 + Math.sin(a) * 34).toFixed(1)}" x2="${(50 + Math.cos(a) * 42).toFixed(1)}" y2="${(50 + Math.sin(a) * 42).toFixed(1)}" class="pb-k-grip"/>`; }).join("")}
  <circle cx="50" cy="50" r="30" class="pb-k-cap"/><rect x="47" y="22" width="6" height="22" rx="3" class="pb-k-mark"/>
</svg>`;

/** Symbole bębna szczęścia (komórki 40×40): podkowa, gwiazdka, koniczyna, siódemka. */
const SYM = {
  shoe: `<path d="M11 8 v14 a9 9 0 0 0 18 0 v-14" class="pb-s-shoe"/><circle cx="11" cy="12" r="1.4" class="pb-s-nail"/><circle cx="29" cy="12" r="1.4" class="pb-s-nail"/><circle cx="12" cy="22" r="1.4" class="pb-s-nail"/><circle cx="28" cy="22" r="1.4" class="pb-s-nail"/>`,
  star: `<path d="M20 6 L23.5 15.5 L33.5 15.8 L25.6 22 L28.5 31.8 L20 26 L11.5 31.8 L14.4 22 L6.5 15.8 L16.5 15.5 Z" class="pb-s-star"/>`,
  clover: `<g class="pb-s-clover"><circle cx="20" cy="13" r="5.5"/><circle cx="13" cy="20" r="5.5"/><circle cx="27" cy="20" r="5.5"/><circle cx="20" cy="27" r="5.5"/></g><path d="M20 20 q3 8 8 12" class="pb-s-stem"/>`,
  seven: `<text x="20" y="31" class="pb-s-seven">7</text>`
};
/** Kolejność symboli na bębnie; komórka 0 widać w spoczynku. */
const REELS = [["shoe", "clover", "seven", "star", "shoe", "clover", "seven", "star", "shoe"], ["star", "seven", "shoe", "clover", "star", "seven", "shoe", "clover", "star"]];
const reel = (cells, i) => `<span class="pb-reel"><svg viewBox="0 0 40 ${cells.length * 40}" class="pb-strip pb-strip-${i}" aria-hidden="true">${cells.map((c, k) => `<g transform="translate(0 ${k * 40})">${SYM[c]}</g>`).join("")}</svg></span>`;

/** Skrzydło listwy S.A.T.S. (lustrzane po drugiej stronie). */
const WING = `<svg class="pb-wing" viewBox="0 0 64 26" aria-hidden="true"><path d="M62 15 C48 4 26 2 2 6 C16 9 22 11 26 13 C18 13 10 15 6 18 C20 18 28 18 34 19 C28 21 22 23 20 25 C34 24 48 22 62 19 Z" class="pb-w-body"/><path d="M58 15 C44 8 30 6 12 7 M58 17 C44 14 28 14 14 16 M58 19 C46 19 36 20 28 23" class="pb-w-line"/></svg>`;

/** Przyciski zakładek pod ekranem: [zakładka karty, napis]. */
const FOOT_TABS = () => [["main", t("pb|STAT")], ["combat", t("pb|COMBAT")], ["gear", t("pb|ITEMS")], ["magic", t("pb|MAGIC")], ["notes", t("pb|DATA")], ["settings", t("pb|SETUP")]];

/** Procent wypełnienia słupka (0–100). */
export const meterPct = (v, m) => (Number(m) > 0 ? Math.max(0, Math.min(100, Math.round(100 * (Number(v) || 0) / Number(m)))) : 0);

/** Ile z trzech kryształów S.A.T.S. świeci: każdy to trzecia część maksimum (zaczęty — świeci). */
export const satsCrystals = (v, m) => (Number(m) > 0 && Number(v) > 0 ? Math.max(1, Math.min(3, Math.ceil(3 * Number(v) / Number(m)))) : 0);

/** Zasoby do obudowy z danych postaci: { sats, luck, strain, rads, taint } → { value, max }. flags — flagi aktora (skażenie). */
export function casingResources(sys, flags = null) {
  const r = sys?.resources ?? {};
  const v = k => ({ value: Number(r[k]?.value) || 0, max: Number(r[k]?.max) || 0 });
  return {
    sats: v("sats"), luck: v("luck"), strain: { ...v("strain"), max: Number(sys?.strainMax ?? r.strain?.max) || 0 }, rads: v("rads"),
    taint: { value: Number(taintOf(flags?.[F]?.taint).pos) || 0, max: TAINT_MAX }
  };
}

/** Części obudowy (HTML): góra (holotaśma, kryształy S.A.T.S., POWER), panel boczny, prawa strona, przyciski. */
export function casingParts({ model = "3000", res = null, tab = "main" } = {}) {
  const R = res ?? casingResources(null);
  const edit = t("click to change");
  const lit = satsCrystals(R.sats.value, R.sats.max);
  const tabLbl = FOOT_TABS().find(([k]) => k === tab)?.[1] ?? FOOT_TABS()[0][1];
  const radsMax = R.rads.max || 1000;
  return {
    top: `<div class="pb-top">
        <div class="pb-tape" title="${esc(t("Holotape slot"))}"><span class="pb-tape-label"><small>STABLE-TEC</small><b>${esc(tabLbl)}</b></span></div>
        <button type="button" class="pb-sats" data-pb-meter="sats" title="${esc(`SATS: ${R.sats.value} / ${R.sats.max} — ${edit}`)}">
          ${WING}<span class="pb-crystals">${[0, 1, 2].map(i => `<i class="${i < lit ? "on" : ""}"><b></b></i>`).join("")}</span>${WING.replace("pb-wing", "pb-wing pb-wing-r")}
          <small>S.A.T.S. ${esc(R.sats.value)}/${esc(R.sats.max)}</small>
        </button>
      </div>
      <div class="pb-power"><button type="button" class="pb-power-btn" data-pb-power title="${esc(t("Power off (close the sheet)"))}"></button><span>POWER<br>OFF</span></div>`,
    side: `<div class="pb-side">
      <div class="pb-gauges">
        <button type="button" class="pb-dial" data-pb-meter="rads" title="${esc(`${t("Rads")}: ${R.rads.value} / ${radsMax} — ${edit}`)}">${gauge("rads", R.rads.value, radsMax)}</button>
        <button type="button" class="pb-dial" data-pb-taint title="${esc(`${t("Taint")}: ${R.taint.value} / ${R.taint.max}`)}">${gauge("taint", R.taint.value, R.taint.max)}</button>
      </div>
      <div class="pb-plate" title="${esc(t("PIPBUCK-{m} SERIES", { m: model }))}"><b>Pip-Buck</b><small>• ${esc(t("Model {m}", { m: model }))} •</small></div>
      <button type="button" class="pb-strain" data-pb-meter="strain" title="${esc(`Strain: ${R.strain.value} / ${R.strain.max} — ${edit}`)}">
        <small>${esc(t("pb|STRAIN"))}</small><span class="pb-htube"><i style="width: ${meterPct(R.strain.value, R.strain.max)}%"></i></span><b>${esc(R.strain.value)}<em>/${esc(R.strain.max)}</em></b>
      </button>
      <div class="pb-compass-box">${COMPASS}</div>
    </div>`,
    right: `<div class="pb-right">
      <button type="button" class="pb-drum${R.luck.value > 0 ? "" : " empty"}" data-action="spendLuck" data-pb-luck title="${esc(`${t("Luck cards")}: ${R.luck.value} / ${R.luck.max} — ${t("Spend a Luck card: something amazing, story improvement or a card for another player")} (${t("right click — change")})`)}">
        <span class="pb-reels">${REELS.map(reel).join("")}</span><small>${esc(t("pb|LUCK"))} ${esc(R.luck.value)}/${esc(R.luck.max)}</small>
      </button>
      <button type="button" class="pb-knob-side" data-pb-knob="color">${KNOB}<small>${esc(t("pb|COLOR"))}</small></button>
      <div class="pb-slot" title="${esc(t("Holotape slot"))}"><span></span><i></i><i></i></div>
      <button type="button" class="pb-knob-side" data-pb-knob="crt">${KNOB}<small>${esc(t("pb|CRT"))}</small></button>
    </div>`,
    shell: `<div class="pb-shell" aria-hidden="true"><i class="pb-strap"></i><i class="pb-strap"></i><div class="pb-body"><i class="pb-corner pb-c-tl"></i><i class="pb-corner pb-c-tr"></i><i class="pb-corner pb-c-bl"></i><i class="pb-corner pb-c-br"></i></div><div class="pb-hump"></div></div>`,
    glass: `<div class="pb-glass" aria-hidden="true"></div>`,
    foot: `<div class="pb-foot">${FOOT_TABS().map(([k, lbl]) => `<button type="button" class="pb-btn" data-pb-tab="${k}"><span>${esc(lbl)}</span><i></i></button>`).join("")}</div>`
  };
}

/** Barwy ekranu w kolejności pokrętła i kąt wskaźnika pokrętła dla każdej. */
const COLORS = ["green", "amber", "blue", "white", "red"];
const COLOR_ANGLE = { green: -60, amber: -30, blue: 0, white: 30, red: 60 };
const COLOR_NAME = { green: "Green", amber: "Amber", blue: "Blue", white: "White", red: "Red" };
const get = (k, d) => { try { return game.settings.get(F, k); } catch { return d; } };

/** Ustaw wskaźniki pokręteł (barwa, CRT) i ich podpowiedzi według ustawień gracza. */
export function syncKnobs(el) {
  const color = get("pipColor", "green"), crt = get("crtEffect", true);
  const c = el?.querySelector(":scope > .pb-right [data-pb-knob=color]");
  if (c) {
    c.querySelector("svg").style.transform = `rotate(${COLOR_ANGLE[color] ?? -60}deg)`;
    c.title = t("Screen color: {c} (click — the next one)", { c: t(COLOR_NAME[color] ?? "Green") });
  }
  const k = el?.querySelector(":scope > .pb-right [data-pb-knob=crt]");
  if (k) {
    k.querySelector("svg").style.transform = `rotate(${crt ? 45 : -45}deg)`;
    k.title = crt ? t("Scan lines: on (click to turn off)") : t("Scan lines: off (click to turn on)");
  }
}

/** Czy animować (ustawienie efektów karty i systemowe „ogranicz ruch”). */
const animated = () => get("sheetEffects", true) !== false && !globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Jednorazowa animacja: klasa cls na elemencie przez ms milisekund (od nowa, gdy już trwa). */
function pulse(node, cls, ms) {
  if (!node) return;
  node.classList.remove(cls);
  void node.offsetWidth;
  node.classList.add(cls);
  clearTimeout(node[`_${cls}`]);
  node[`_${cls}`] = setTimeout(() => node.classList.remove(cls), ms);
}

/**
 * Animacja ekranu: "on" — włączenie (holotaśma wsuwa się od góry, kreska rozwija się w obraz, igły tarcz wędrują
 * od zera), "off" — wyłączenie (obraz zwija się w kropkę i obudowa znika), "fold" — zwinięcie do paska (jak "off",
 * ale obudowa zostaje). Zwraca obietnicę końca animacji.
 */
export function powerAnim(app, kind) {
  const el = app?.element;
  if (!el?.classList.contains("pb-casing") || !animated()) return Promise.resolve();
  const cls = `pb-anim-${kind}`;
  el.classList.remove("pb-anim-on", "pb-anim-off", "pb-anim-fold");
  void el.offsetWidth;
  el.classList.add(cls);
  const ms = kind === "on" ? 1100 : 560;
  return new Promise(res => setTimeout(() => { if (kind === "on") el.classList.remove(cls); res(); }, ms));
}

/** Zakręć bębnem szczęścia: kind "spend" (wydana karta), "crit" (krytyczny sukces) albo "fumble" (krytyczna porażka). */
export function spinDrum(el, kind = "spend") {
  if (!animated()) return;
  const d = el?.querySelector(":scope > .pb-right .pb-drum");
  if (!d) return;
  d.classList.remove("pb-spin-spend", "pb-spin-crit", "pb-spin-fumble");
  pulse(d, `pb-spin-${kind}`, 1700);
}

/** Szerokość okna z obudową przy otwarciu: ekran ok. 910 × 510 px (16:9). */
export const CASING_WIDTH = 1180;

/** Czy karta ma obudowę: postać z założonym PipBuckiem. */
export const wearsPipbuck = actor => actor?.type === "character" && !!devices(actor).pipbuck;

/**
 * Dopasuj przyciski obudowy i podpis holotaśmy do bieżącej głównej zakładki karty. Przy zmianie zakładki nowy
 * przycisk błyska, a holotaśma wyskakuje i wraca z nowym podpisem.
 */
export function syncCasingTabs(app) {
  const el = app?.element;
  if (!el) return;
  const tab = app.tabGroups?.primary;
  const changed = app._pbTab !== undefined && app._pbTab !== tab;
  app._pbTab = tab;
  el.querySelectorAll(":scope > .pb-foot [data-pb-tab]").forEach(b => {
    const on = tab === b.dataset.pbTab;
    b.classList.toggle("active", on);
    if (on && changed && animated()) pulse(b, "pb-press", 650);
  });
  const lbl = FOOT_TABS().find(([k]) => k === tab)?.[1];
  const label = el.querySelector(":scope > .pb-top .pb-tape-label b");
  if (!label || !lbl || label.textContent === lbl) return;
  if (!changed || !animated()) { label.textContent = lbl; return; }
  pulse(el.querySelector(":scope > .pb-top .pb-tape"), "pb-tape-swap", 620);
  setTimeout(() => { label.textContent = lbl; }, 260);
}

/** Nałóż albo zdejmij obudowę na okno karty (app — aplikacja karty, wywoływane po każdym renderze). */
export function applyCasing(app, actor) {
  const el = app?.element;
  if (!el) return;
  const pip = actor?.type === "character" ? devices(actor).pipbuck : null;
  // na telefonie bez obudowy — za szeroka (phone.mjs)
  const on = !!pip && !document.body.classList.contains("foe-phone") && almanacOn();
  el.classList.toggle("pb-casing", on);
  let hand = "left";
  try { hand = game.settings.get(F, "pipbuckHand"); } catch { /* przed init */ }
  el.classList.toggle("pb-mirror", on && hand === "right");
  el.querySelectorAll(":scope > :is(.pb-shell, .pb-glass, .pb-top, .pb-power, .pb-side, .pb-right, .pb-foot)").forEach(n => n.remove());
  if (!on) return;
  el.classList.toggle("pb-fx", animated());
  const res = casingResources(actor.system, actor.flags);
  const parts = casingParts({ model: pipbuckModel(pip.name), res, tab: app.tabGroups?.primary });
  el.insertAdjacentHTML("afterbegin", parts.shell);
  el.insertAdjacentHTML("beforeend", parts.glass + parts.top + parts.side + parts.right + parts.foot);
  syncKnobs(el);
  // zmiany od poprzedniego renderu: mniej kart szczęścia — bęben się kręci; mniej SATS — kryształy gasną
  const last = app._pbLast;
  app._pbLast = { luck: res.luck.value, sats: satsCrystals(res.sats.value, res.sats.max) };
  if (last && animated()) {
    if (res.luck.value < last.luck) spinDrum(el, "spend");
    const now = app._pbLast.sats;
    el.querySelectorAll(":scope > .pb-top .pb-crystals i").forEach((c, i) => {
      if (i < last.sats && i >= now) pulse(c, "pb-fading", 900);
      if (i >= last.sats && i < now) pulse(c, "pb-lighting", 700);
    });
  }
  el.querySelector(":scope > .pb-right [data-pb-knob=color]")?.addEventListener("click", async ev => {
    ev.preventDefault();
    const cur = get("pipColor", "green");
    await game.settings.set(F, "pipColor", COLORS[(COLORS.indexOf(cur) + 1) % COLORS.length]);
    syncKnobs(el);
  });
  el.querySelector(":scope > .pb-right [data-pb-knob=crt]")?.addEventListener("click", async ev => {
    ev.preventDefault();
    await game.settings.set(F, "crtEffect", !get("crtEffect", true));
    syncKnobs(el);
  });
  // pierwsze otwarcie karty — okno dość szerokie na duży ekran 16:9 (wysokość liczy CSS) i ekran się włącza
  if (!app._pbPowered) {
    app._pbPowered = true;
    const w = Math.min(CASING_WIDTH, Math.max(980, (globalThis.innerWidth || CASING_WIDTH) - 40));
    if ((app.position?.width ?? 0) < w) try { app.setPosition({ width: w }); } catch { /* okno bez pozycji */ }
    powerAnim(app, "on");
  }
  el.querySelector(":scope > .pb-power [data-pb-power]")?.addEventListener("click", ev => { ev.preventDefault(); app.close(); });
  syncCasingTabs(app);
  el.querySelectorAll(":scope > :is(.pb-top, .pb-side) [data-pb-meter]").forEach(b => {
    b.addEventListener("click", ev => { ev.preventDefault(); editResource(app, actor, b.dataset.pbMeter); });
  });
  // bęben: klik — wydaj kartę szczęścia (data-action karty), prawy klik — zmień liczbę kart
  el.querySelector(":scope > .pb-right [data-pb-luck]")?.addEventListener("contextmenu", ev => {
    ev.preventDefault(); ev.stopPropagation();
    editResource(app, actor, "luck");
  });
  // tarcza skażenia: zakładka WALKA, gdzie jest suwak skażenia
  el.querySelector(":scope > .pb-side [data-pb-taint]")?.addEventListener("click", ev => {
    ev.preventDefault();
    try { app.changeTab("combat", "primary"); } catch { /* karta bez tej zakładki */ }
  });
  el.querySelectorAll(":scope > .pb-foot [data-pb-tab]").forEach(b => {
    b.addEventListener("click", ev => {
      ev.preventDefault();
      try { app.changeTab(b.dataset.pbTab, "primary"); } catch { /* karta bez tej zakładki */ }
      syncCasingTabs(app);
    });
  });
}

/** Krytyk na czacie (rzut postaci): bęben szczęścia na jej obudowie się kręci. */
function onChatCrit(msg) {
  const html = String(msg?.content ?? "");
  const kind = /class="[^"]*\bcrit-success\b/.test(html) ? "crit" : /class="[^"]*\bcrit-fail\b/.test(html) ? "fumble" : null;
  const id = msg?.speaker?.actor;
  if (!kind || !id) return;
  for (const app of foundry.applications.instances?.values?.() ?? []) {
    if (app.document?.id === id && app.element?.classList.contains("pb-casing")) spinDrum(app.element, kind);
  }
}

/** Pola do zmiany w okienku zasobu: [ścieżka, etykieta]. Maksimum Strain tylko u postaci bez magii (u magów liczone). */
export function resourceFields(key, sys) {
  const base = [[`system.resources.${key}.value`, t("Value")]];
  if (key === "strain" && !sys?.caster) base.push(["system.resources.strain.max", t("Max strain")]);
  // karty spalone na zawsze (zasada domowa) — poprawia tylko MG
  if (key === "luck" && globalThis.game?.user?.isGM) base.push(["system.resources.luck.burned", t("Burned cards (GM)")]);
  return base;
}

const RES_TITLE = () => ({ sats: "SATS", luck: t("Luck cards"), strain: "Strain", rads: t("Rads") });

/** Okienko zmiany zasobu (kliknięcie w tarczę albo słupek na obudowie). */
/* Okno zmiany zasobu: jedno naraz. Enter w polu zapisuje i zamyka okno, a przytrzymany Enter trafiał potem
   w przycisk zegara na obudowie (fokus wraca na niego) i otwierał drugie okno — ukryte, które blokowało kartę
   aż do Esc. Teraz drugie okno nie powstaje (także chwilę po zamknięciu), a okno nie jest modalne. */
let editing = false, editedAt = 0;
async function editResource(app, actor, key) {
  const title = RES_TITLE()[key];
  if (!app?.isEditable || !title) return;
  if (editing || Date.now() - editedAt < 400) return;
  editing = true;
  try { await editResourceDialog(app, actor, key, title); }
  finally {
    editing = false; editedAt = Date.now();
    document.activeElement?.blur?.();
  }
}

async function editResourceDialog(app, actor, key, title) {
  const R = casingResources(actor.system)[key];
  const fields = resourceFields(key, actor.system);
  const get = path => foundry.utils.getProperty(actor, path);
  const content = fields.map(([path, lbl]) => `<div class="form-group"><label>${esc(lbl)}</label>
    <input type="number" name="${path}" value="${esc(get(path) ?? 0)}" ${path.endsWith(".value") ? "autofocus" : ""}></div>`).join("")
    + (fields.length === 1 ? `<p class="hint">${esc(t("Maximum: {n}", { n: R.max }))}</p>` : "");
  const data = await foundry.applications.api.DialogV2.prompt({
    window: { title: `${title} — ${actor.name}` },
    content,
    ok: { label: t("Save"), callback: (event, button) => Object.fromEntries(fields.map(([path]) => [path, Number(button.form.elements[path]?.value) || 0])) },
    modal: false,
    rejectClose: false
  }).catch(() => null);
  if (data) await actor.update(data);
}

export function registerCasingSettings() {
  Hooks.on("createChatMessage", onChatCrit);
  game.settings.register(F, "pipbuckHand", {
    name: "PipBuck on the left or right foreleg",
    hint: "With a worn PipBuck the character sheet sits in its casing: on the left foreleg the side panel (gauge, radio) is on the left, on the right foreleg — on the right. Only on your screen.",
    scope: "client", config: true, type: String, default: "left",
    choices: { left: "Left foreleg", right: "Right foreleg" },
    onChange: () => {
      for (const app of foundry.applications.instances?.values?.() ?? []) if (app.document?.documentName === "Actor") app.render?.();
    }
  });
}
