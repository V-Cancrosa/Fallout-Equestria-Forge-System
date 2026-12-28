/**
 * Obudowa PipBucka zamiast zwykłego okna karty (tylko z założonym PipBuckiem) — wersja 3.0, złożona z arkusza części
 * od użytkownika (assets/pipbuck/*.webp). Korpus z otworem 16:9 na kartę, po boku pokrywa z napisem, tarcze RAD
 * i TAINT oraz bęben szczęścia (kręci się, gdy ubywa kart szczęścia albo na czacie padnie krytyk tej postaci).
 * Pod ekranem: okienka STRAIN i kart szczęścia, pięć klawiszy zakładek, trzy kryształy S.A.T.S. (gasną, gdy ubywa
 * punktów), gniazdo holotaśm (taśma wsuwa się z nazwą zakładki), strzałki zakładek i przełącznik linii CRT, menu
 * (ustawienia karty), zasilanie (zamyka kartę), pokrętło barwy ekranu i gniazdo kabla, które wysuwa zatokę na moduły
 * (radio, mapa, kryształ zaklęć, StealthBuck — na razie ozdoba). Bursztynowa lampa miga przy wysokich radach.
 * Wymiary w CSS podane są w pikselach arkusza (całość 1374 × 730) i skalują się z szerokością okna. Lewe albo prawe
 * kopyto — ustawienie gracza („pipbuckHand”): prawe to odbicie lustrzane, z napisem na pokrywie nieodwróconym.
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

/** Tarcze mają łuk 108° (od −54° do +54° od pionu); kąt igły dla wartości v z max. */
export const SWEEP = 108;
export function gaugeAngle(v, max) {
  const m = Number(max) > 0 ? Number(max) : 1;
  return Math.round((Math.max(0, Math.min(1, (Number(v) || 0) / m)) * SWEEP - SWEEP / 2) * 10) / 10;
}

/** Od tej części maksimum radów miga bursztynowa lampa na obudowie. */
export const RADS_ALARM = .6;

const ART = "systems/foe-rpg/assets/pipbuck";
const gauge = (kind, value, max) => `<img src="${ART}/gauge-${kind === "rads" ? "rad" : "taint"}.webp" alt=""><img class="pb-g-needle" src="${ART}/needle.webp" alt="" style="--a: ${gaugeAngle(value, max)}deg">`;

/** Moduły do zatoki pod obudową: [plik, nazwa]. */
const MODULES = () => [["radio", t("pb|Radio module")], ["map", t("pb|Map module")], ["crystal", t("pb|Spell crystal module")], ["stealth", t("pb|StealthBuck module")]];

/** Symbole bębna szczęścia (komórki 40×40): podkowa, gwiazdka, koniczyna, siódemka. */
const SYM = {
  shoe: `<path d="M11 8 v14 a9 9 0 0 0 18 0 v-14" class="pb-s-shoe"/><circle cx="11" cy="12" r="1.4" class="pb-s-nail"/><circle cx="29" cy="12" r="1.4" class="pb-s-nail"/><circle cx="12" cy="22" r="1.4" class="pb-s-nail"/><circle cx="28" cy="22" r="1.4" class="pb-s-nail"/>`,
  star: `<path d="M20 6 L23.5 15.5 L33.5 15.8 L25.6 22 L28.5 31.8 L20 26 L11.5 31.8 L14.4 22 L6.5 15.8 L16.5 15.5 Z" class="pb-s-star"/>`,
  clover: `<g class="pb-s-clover"><circle cx="20" cy="13" r="5.5"/><circle cx="13" cy="20" r="5.5"/><circle cx="27" cy="20" r="5.5"/><circle cx="20" cy="27" r="5.5"/></g><path d="M20 20 q3 8 8 12" class="pb-s-stem"/>`,
  seven: `<text x="20" y="31" class="pb-s-seven">7</text>`
};
/** Kolejność symboli na trzech bębnach; komórka 0 widać w spoczynku. */
const REELS = [["clover", "shoe", "seven", "star", "clover", "shoe", "seven", "star", "clover"], ["shoe", "seven", "star", "clover", "shoe", "seven", "star", "clover", "shoe"], ["clover", "star", "seven", "shoe", "clover", "star", "seven", "shoe", "clover"]];
const reel = (cells, i) => `<span class="pb-reel"><svg viewBox="0 0 40 ${cells.length * 44}" class="pb-strip pb-strip-${i}" aria-hidden="true">${cells.map((c, k) => `<g transform="translate(0 ${k * 44 + 2})">${SYM[c]}</g>`).join("")}</svg></span>`;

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

/** Części obudowy (HTML): korpus i ozdoby, tarcze i bęben, listwa pod ekranem, zatoka na moduły. */
export function casingParts({ model = "3000", res = null, tab = "main", bay = false, module = 0 } = {}) {
  const R = res ?? casingResources(null);
  const edit = t("click to change");
  const lit = satsCrystals(R.sats.value, R.sats.max);
  const tabs = FOOT_TABS();
  const tabLbl = tabs.find(([k]) => k === tab)?.[1] ?? tabs[0][1];
  const radsMax = R.rads.max || 1000;
  const btn = (cls, attrs, title, html = "") => `<button type="button" class="pb-hit ${cls}" ${attrs} title="${esc(title)}" aria-label="${esc(title)}">${html}</button>`;
  const [modFile, modName] = MODULES()[module] ?? MODULES()[0];
  return {
    shell: `<div class="pb-shell" aria-hidden="true"><i class="pb-lamp${R.rads.value >= radsMax * RADS_ALARM ? " on" : ""}"></i><div class="pb-body"></div><i class="pb-glow"></i><div class="pb-logo">${model === "3000" ? "" : `<b>${esc(model)}</b>`}</div></div>`,
    glass: `<div class="pb-glass" aria-hidden="true"></div>`,
    side: `<div class="pb-side">
      ${btn("pb-dial pb-dial-rads", 'data-pb-meter="rads"', `${t("Rads")}: ${R.rads.value} / ${radsMax} — ${edit}`, gauge("rads", R.rads.value, radsMax))}
      ${btn("pb-dial pb-dial-taint", "data-pb-taint", `${t("Taint")}: ${R.taint.value} / ${R.taint.max}`, gauge("taint", R.taint.value, R.taint.max))}
      ${btn(`pb-drum${R.luck.value > 0 ? "" : " empty"}`, 'data-action="spendLuck" data-pb-luck', `${t("Luck cards")}: ${R.luck.value} / ${R.luck.max} — ${t("Spend a Luck card: something amazing, story improvement or a card for another player")} (${t("right click — change")})`, REELS.map(reel).join(""))}
    </div>`,
    foot: `<div class="pb-foot">
      ${btn("pb-read pb-strain", 'data-pb-meter="strain"', `Strain: ${R.strain.value} / ${R.strain.max} — ${edit}`, `<small>${esc(t("pb|STRAIN"))}</small><b>${esc(R.strain.value)}/${esc(R.strain.max)}</b>`)}
      ${btn("pb-read pb-luck", 'data-pb-meter="luck"', `${t("Luck cards")}: ${R.luck.value} / ${R.luck.max} — ${edit}`, `<small>${esc(t("pb|LUCK"))}</small><b>${esc(R.luck.value)}/${esc(R.luck.max)}</b>`)}
      ${btn("pb-prev", 'data-pb-step="-1"', t("Previous tab"))}${btn("pb-crt", "data-pb-crt", "")}${btn("pb-next", 'data-pb-step="1"', t("Next tab"))}
      ${tabs.slice(0, 5).map(([k, lbl], i) => `<button type="button" class="pb-btn" data-pb-tab="${k}" style="--i: ${i}"><span>${esc(lbl)}</span></button>`).join("")}
      ${btn("pb-menu", 'data-pb-tab="settings"', t("Settings"))}
      ${btn("pb-power", "data-pb-power", t("Power off (close the sheet)"))}
      ${btn("pb-sats", 'data-pb-meter="sats"', `SATS: ${R.sats.value} / ${R.sats.max} — ${edit}`, `<span class="pb-crystals">${[0, 1, 2].map(i => `<i class="${i < lit ? "on" : ""}"></i>`).join("")}</span><small>${esc(R.sats.value)}/${esc(R.sats.max)}</small>`)}
      ${btn("pb-color", "data-pb-color", "")}
      ${btn("pb-eject", "data-pb-eject", t("Eject the holotape"))}
      ${btn("pb-plug", `data-pb-bay aria-expanded="${bay}"`, t("Module bay: slide out or in"))}
      <div class="pb-slot"><div class="pb-tape"><b>${esc(tabLbl)}</b></div></div>
    </div>`,
    bay: `<div class="pb-bay${bay ? " open" : ""}">${btn("pb-module", `data-pb-module="${esc(modFile)}"`, t("{m} — click: the next module", { m: modName }), `<img src="${ART}/module-${esc(modFile)}.webp" alt="">`)}</div><div class="pb-cable" aria-hidden="true"></div>`
  };
}

/** Barwy ekranu w kolejności pokrętła. */
const COLORS = ["green", "amber", "blue", "white", "red"];
const COLOR_NAME = { green: "Green", amber: "Amber", blue: "Blue", white: "White", red: "Red" };
const get = (k, d) => { try { return game.settings.get(F, k); } catch { return d; } };

/** Podpowiedzi pokrętła barwy i przełącznika linii CRT według ustawień gracza. */
export function syncKnobs(el) {
  const color = get("pipColor", "green"), crt = get("crtEffect", true);
  const set = (sel, title) => { const n = el?.querySelector(`:scope > .pb-foot ${sel}`); if (n) { n.title = title; n.setAttribute("aria-label", title); } };
  set("[data-pb-color]", t("Screen color: {c} (click — the next one)", { c: t(COLOR_NAME[color] ?? "Green") }));
  set("[data-pb-crt]", crt ? t("Scan lines: on (click to turn off)") : t("Scan lines: off (click to turn on)"));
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
 * Animacja ekranu: "on" — włączenie (holotaśma wsuwa się w gniazdo, kreska rozwija się w obraz, igły tarcz wędrują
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
  const d = el?.querySelector(":scope > .pb-side .pb-drum");
  if (!d) return;
  d.classList.remove("pb-spin-spend", "pb-spin-crit", "pb-spin-fumble");
  pulse(d, `pb-spin-${kind}`, 1700);
}

/** Szerokość okna z obudową przy otwarciu: ekran ok. 910 × 510 px (16:9). Proporcje całości: 1374 × 730. */
export const CASING_WIDTH = 1420;
export const CASING_MIN = 1080;

/** Szerokość, w której cała obudowa mieści się w oknie przeglądarki. */
export function casingWidth(vw, vh) {
  const byHeight = ((Number(vh) || 900) - 40) * 1374 / 730;
  return Math.round(Math.max(CASING_MIN, Math.min(CASING_WIDTH, (Number(vw) || CASING_WIDTH) - 40, byHeight)));
}

/** Czy karta ma obudowę: postać z założonym PipBuckiem. */
export const wearsPipbuck = actor => actor?.type === "character" && !!devices(actor).pipbuck;

/**
 * Dopasuj przyciski obudowy i podpis holotaśmy do bieżącej głównej zakładki karty. Przy zmianie zakładki nowy
 * klawisz błyska, a holotaśma wyskakuje i wraca z nowym podpisem.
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
  const label = el.querySelector(":scope > .pb-foot .pb-tape b");
  if (!label || !lbl || label.textContent === lbl) return;
  label.textContent = lbl;
  if (changed) insertTape(el);
}

/** Holotaśma wysuwa się nad gniazdo i wraca. */
function insertTape(el) {
  if (animated()) pulse(el?.querySelector(":scope > .pb-foot .pb-tape"), "pb-tape-swap", 1300);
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
  el.querySelectorAll(":scope > :is(.pb-shell, .pb-glass, .pb-side, .pb-foot, .pb-bay, .pb-cable)").forEach(n => n.remove());
  if (!on) return;
  el.classList.toggle("pb-fx", animated());
  const res = casingResources(actor.system, actor.flags);
  const parts = casingParts({ model: pipbuckModel(pip.name), res, tab: app.tabGroups?.primary, bay: !!app._pbBay, module: app._pbModule ?? 0 });
  el.insertAdjacentHTML("afterbegin", parts.shell);
  el.insertAdjacentHTML("beforeend", parts.glass + parts.side + parts.foot + parts.bay);
  syncKnobs(el);
  // zmiany od poprzedniego renderu: mniej kart szczęścia — bęben się kręci; mniej SATS — kryształy gasną
  const last = app._pbLast;
  app._pbLast = { luck: res.luck.value, sats: satsCrystals(res.sats.value, res.sats.max) };
  if (last && animated()) {
    if (res.luck.value < last.luck) spinDrum(el, "spend");
    const now = app._pbLast.sats;
    el.querySelectorAll(":scope > .pb-foot .pb-crystals i").forEach((c, i) => {
      if (i < last.sats && i >= now) pulse(c, "pb-fading", 900);
      if (i >= last.sats && i < now) pulse(c, "pb-lighting", 700);
    });
  }
  el.querySelector(":scope > .pb-foot [data-pb-color]")?.addEventListener("click", async ev => {
    ev.preventDefault();
    const cur = get("pipColor", "green");
    await game.settings.set(F, "pipColor", COLORS[(COLORS.indexOf(cur) + 1) % COLORS.length]);
    syncKnobs(el);
  });
  el.querySelector(":scope > .pb-foot [data-pb-crt]")?.addEventListener("click", async ev => {
    ev.preventDefault();
    await game.settings.set(F, "crtEffect", !get("crtEffect", true));
    syncKnobs(el);
  });
  // pierwsze otwarcie karty — okno dość szerokie na duży ekran 16:9 (wysokość liczy CSS) i ekran się włącza
  if (!app._pbPowered) {
    app._pbPowered = true;
    const w = casingWidth(globalThis.innerWidth, globalThis.innerHeight);
    if ((app.position?.width ?? 0) < w) try { app.setPosition({ width: w }); } catch { /* okno bez pozycji */ }
    powerAnim(app, "on");
  }
  el.querySelector(":scope > .pb-foot [data-pb-power]")?.addEventListener("click", ev => { ev.preventDefault(); app.close(); });
  syncCasingTabs(app);
  bindExtras(app, el);
  el.querySelectorAll(":scope > :is(.pb-side, .pb-foot) [data-pb-meter]").forEach(b => {
    b.addEventListener("click", ev => { ev.preventDefault(); editResource(app, actor, b.dataset.pbMeter); });
  });
  // bęben: klik — wydaj kartę szczęścia (data-action karty), prawy klik — zmień liczbę kart
  el.querySelector(":scope > .pb-side [data-pb-luck]")?.addEventListener("contextmenu", ev => {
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

/** Strzałki, gniazdo holotaśm i zatoka na moduły (stan zatoki pamięta otwarta karta). */
function bindExtras(app, el) {
  const q = sel => el.querySelector(`:scope > ${sel}`);
  el.querySelectorAll(":scope > .pb-foot [data-pb-step]").forEach(b => b.addEventListener("click", ev => {
    ev.preventDefault();
    const ids = FOOT_TABS().map(([k]) => k), step = Number(b.dataset.pbStep);
    const i = Math.max(0, ids.indexOf(app.tabGroups?.primary));
    try { app.changeTab(ids[(i + step + ids.length) % ids.length], "primary"); } catch { /* karta bez tej zakładki */ }
    syncCasingTabs(app);
  }));
  q(".pb-foot [data-pb-eject]")?.addEventListener("click", ev => { ev.preventDefault(); insertTape(el); });
  q(".pb-foot [data-pb-bay]")?.addEventListener("click", ev => {
    ev.preventDefault();
    app._pbBay = !app._pbBay;
    q(".pb-bay")?.classList.toggle("open", app._pbBay);
    ev.currentTarget.setAttribute("aria-expanded", String(app._pbBay));
  });
  q(".pb-bay [data-pb-module]")?.addEventListener("click", ev => {
    ev.preventDefault();
    const list = MODULES(), b = ev.currentTarget;
    app._pbModule = ((app._pbModule ?? 0) + 1) % list.length;
    const [file, name] = list[app._pbModule], title = t("{m} — click: the next module", { m: name });
    b.dataset.pbModule = file;
    b.querySelector("img").src = `${ART}/module-${file}.webp`;
    b.title = title; b.setAttribute("aria-label", title);
    if (animated()) pulse(b, "pb-dock", 450);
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
