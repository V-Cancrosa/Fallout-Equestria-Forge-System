/**
 * Obudowa PipBucka zamiast zwykłego okna karty (tylko z założonym PipBuckiem): ekran z grubą ramką, tabliczka
 * „PIPBUCK-… SERIES · STABLE-TEC” i czerwony przycisk POWER (zamyka kartę) u góry, panel boczny (tarcza RAD z podziałką,
 * tabliczka z modelem), z drugiej strony małe pokrętła BARWA (kolor ekranu) i EFEKT (linie CRT) oraz szczelina na
 * holotaśmy, pod ekranem okrągłe przyciski zakładek; pastelowe paski Stable-Tec, nity, rdza i rysy. Sylwetka urządzenia
 * z wypukłym panelem bocznym i skórzanymi paskami, które wychodzą nad i pod okno; włączanie i wyłączanie ekranu (powerAnim). Rysunek własny według szkicu PipBucka 3000 (inspiracja: jeffk38uk). Lewe albo prawe kopyto —
 * ustawienie gracza („pipbuckHand”). Zasoby postaci są na obudowie, a nie na ekranie: igła tarczy RAD pokazuje rady,
 * pod tabliczką trzy słupki — SATS, Szczęście, Strain. Kliknięcie w tarczę albo słupek otwiera okienko do zmiany wartości.
 */
import { almanacOn } from "./almanac.mjs";
import { t } from "./i18n.mjs";
import { devices } from "./skins.mjs";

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

/** Tarcza miernika (półkole z podziałką co 100 radów, opis 0 / 5 / 10 × 100); igła według radów postaci. */
const GAUGE = (rads = 0, max = 1000) => {
  const a = Math.PI * (1 - radNeedle(rads, max) / 180);
  return `<svg class="pb-gauge" viewBox="0 0 100 100" aria-hidden="true">
  <circle cx="50" cy="50" r="46" class="pb-g-rim"/><circle cx="50" cy="50" r="40" class="pb-g-face"/>
  ${Array.from({ length: 11 }, (_, i) => { const a = Math.PI * (1 - i / 10); const x1 = 50 + Math.cos(a) * 33, y1 = 58 - Math.sin(a) * 33, x2 = 50 + Math.cos(a) * 38, y2 = 58 - Math.sin(a) * 38; return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" class="pb-g-tick"/>`; }).join("")}
  <path d="M15 58 A35 35 0 0 1 85 58" class="pb-g-arc"/>
  ${[0, 5, 10].map((v, i) => { const b = Math.PI * (1 - i / 2); return `<text x="${(50 + Math.cos(b) * 26).toFixed(1)}" y="${(61 - Math.sin(b) * 26).toFixed(1)}" class="pb-g-num">${v}</text>`; }).join("")}
  <text x="50" y="80" class="pb-g-lbl">RAD</text><text x="50" y="88" class="pb-g-unit">×100</text>
  <line x1="50" y1="58" x2="${(50 + Math.cos(a) * 30).toFixed(1)}" y2="${(58 - Math.sin(a) * 30).toFixed(1)}" class="pb-g-needle"/><circle cx="50" cy="58" r="3.5" class="pb-g-hub"/>
  <circle cx="22" cy="22" r="2.2" class="pb-g-screw"/><circle cx="78" cy="22" r="2.2" class="pb-g-screw"/>
</svg>`;
};

/** Pokrętło radia: karbowany obwód i znacznik. */
const KNOB = `<svg class="pb-knob" viewBox="0 0 100 100" aria-hidden="true">
  <circle cx="50" cy="50" r="44" class="pb-k-base"/>
  ${Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2; return `<line x1="${(50 + Math.cos(a) * 34).toFixed(1)}" y1="${(50 + Math.sin(a) * 34).toFixed(1)}" x2="${(50 + Math.cos(a) * 42).toFixed(1)}" y2="${(50 + Math.sin(a) * 42).toFixed(1)}" class="pb-k-grip"/>`; }).join("")}
  <circle cx="50" cy="50" r="30" class="pb-k-cap"/><rect x="47" y="22" width="6" height="22" rx="3" class="pb-k-mark"/>
</svg>`;

/** Przyciski zakładek pod ekranem: [zakładka karty, napis]. */
const FOOT_TABS = () => [["main", t("pb|STAT")], ["combat", t("pb|COMBAT")], ["gear", t("pb|ITEMS")], ["magic", t("pb|MAGIC")], ["notes", t("pb|DATA")], ["settings", t("pb|SETUP")]];

/** Procent wypełnienia słupka (0–100). */
export const meterPct = (v, m) => (Number(m) > 0 ? Math.max(0, Math.min(100, Math.round(100 * (Number(v) || 0) / Number(m)))) : 0);

/** Zasoby do obudowy z danych postaci: { sats, luck, strain, rads } → { value, max }. */
export function casingResources(sys) {
  const r = sys?.resources ?? {};
  const v = k => ({ value: Number(r[k]?.value) || 0, max: Number(r[k]?.max) || 0 });
  return { sats: v("sats"), luck: v("luck"), strain: { ...v("strain"), max: Number(sys?.strainMax ?? r.strain?.max) || 0 }, rads: v("rads") };
}

/** Słupek zasobu na panelu bocznym. */
const meter = (key, label, { value, max }, title) => `<button type="button" class="pb-meter" data-pb-meter="${key}" title="${esc(title)}">
  <small>${esc(label)}</small>
  <span class="pb-tube"><i style="height: ${meterPct(value, max)}%"></i></span>
  <b>${esc(value)}<em>/${esc(max)}</em></b>
</button>`;

/** Części obudowy (HTML): góra (tabliczka, POWER), panel boczny, prawa strona (pokrętła, holotaśmy), przyciski. */
export function casingParts({ model = "3000", res = null } = {}) {
  const R = res ?? casingResources(null);
  const edit = t("click to change");
  return {
    top: `<div class="pb-top"><div class="pb-nameplate"><b>${esc(t("PIPBUCK-{m} SERIES", { m: model }))}</b><small>STABLE-TEC</small></div></div>
      <div class="pb-power"><button type="button" class="pb-power-btn" data-pb-power title="${esc(t("Power off (close the sheet)"))}"></button><span>POWER<br>OFF</span></div>`,
    side: `<div class="pb-side">
      <button type="button" class="pb-dial" data-pb-meter="rads" title="${esc(`${t("Rads")}: ${R.rads.value} / ${R.rads.max} — ${edit}`)}">${GAUGE(R.rads.value, R.rads.max)}</button>
      <div class="pb-plate"><b>Pip-Buck</b><small>• ${esc(t("Model {m}", { m: model }))} •</small></div>
      <div class="pb-meters">
        ${meter("sats", t("pb|SATS"), R.sats, `SATS: ${R.sats.value} / ${R.sats.max} — ${edit}`)}
        ${meter("luck", t("pb|LUCK"), R.luck, `${t("Luck cards")}: ${R.luck.value} / ${R.luck.max} — ${edit}`)}
        ${meter("strain", t("pb|STRAIN"), R.strain, `Strain: ${R.strain.value} / ${R.strain.max} — ${edit}`)}
      </div>
      <button type="button" class="pb-luck" data-action="spendLuck" title="${esc(t("Spend a Luck card: something amazing, story improvement or a card for another player"))}"><i class="fa-solid fa-clover"></i></button>
    </div>`,
    right: `<div class="pb-right">
      <button type="button" class="pb-knob-side" data-pb-knob="color">${KNOB}<small>${esc(t("pb|COLOR"))}</small></button>
      <div class="pb-slot" title="${esc(t("Holotape slot"))}"><span></span></div>
      <button type="button" class="pb-knob-side" data-pb-knob="crt">${KNOB}<small>${esc(t("pb|CRT"))}</small></button>
    </div>`,
    shell: `<div class="pb-shell" aria-hidden="true"><i class="pb-strap"></i><i class="pb-strap"></i><div class="pb-body"></div><div class="pb-hump"></div></div>`,
    glass: `<div class="pb-glass" aria-hidden="true"></div>`,
    foot: `<div class="pb-foot">${FOOT_TABS().map(([tab, lbl]) => `<button type="button" class="pb-btn" data-pb-tab="${tab}"><span>${esc(lbl)}</span><i></i></button>`).join("")}</div>`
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

/**
 * Animacja ekranu: "on" — włączenie (kreska rozwija się w obraz), "off" — wyłączenie (obraz zwija się w kropkę
 * i obudowa znika), "fold" — zwinięcie do paska (jak "off", ale obudowa zostaje). Zwraca obietnicę końca animacji.
 */
export function powerAnim(app, kind) {
  const el = app?.element;
  if (!el?.classList.contains("pb-casing") || !animated()) return Promise.resolve();
  const cls = `pb-anim-${kind}`;
  el.classList.remove("pb-anim-on", "pb-anim-off", "pb-anim-fold");
  void el.offsetWidth;
  el.classList.add(cls);
  const ms = kind === "on" ? 950 : 560;
  return new Promise(res => setTimeout(() => { if (kind === "on") el.classList.remove(cls); res(); }, ms));
}

/** Czy karta ma obudowę: postać z założonym PipBuckiem. */
export const wearsPipbuck = actor => actor?.type === "character" && !!devices(actor).pipbuck;

/** Dopasuj przyciski obudowy do bieżącej głównej zakładki karty. */
export function syncCasingTabs(app) {
  app?.element?.querySelectorAll(":scope > .pb-foot [data-pb-tab]").forEach(b => {
    b.classList.toggle("active", app.tabGroups?.primary === b.dataset.pbTab);
  });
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
  const parts = casingParts({ model: pipbuckModel(pip.name), res: casingResources(actor.system) });
  el.insertAdjacentHTML("afterbegin", parts.shell);
  el.insertAdjacentHTML("beforeend", parts.glass + parts.top + parts.side + parts.right + parts.foot);
  syncKnobs(el);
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
  // pierwsze otwarcie karty — ekran się włącza
  if (!app._pbPowered) { app._pbPowered = true; powerAnim(app, "on"); }
  el.querySelector(":scope > .pb-power [data-pb-power]")?.addEventListener("click", ev => { ev.preventDefault(); app.close(); });
  syncCasingTabs(app);
  el.querySelectorAll(":scope > .pb-side [data-pb-meter]").forEach(b => {
    b.addEventListener("click", ev => { ev.preventDefault(); editResource(app, actor, b.dataset.pbMeter); });
  });
  el.querySelectorAll(":scope > .pb-foot [data-pb-tab]").forEach(b => {
    b.addEventListener("click", ev => {
      ev.preventDefault();
      try { app.changeTab(b.dataset.pbTab, "primary"); } catch { /* karta bez tej zakładki */ }
      syncCasingTabs(app);
    });
  });
}

/** Pola do zmiany w okienku zasobu: [ścieżka, etykieta]. Maksimum Strain tylko u postaci bez magii (u magów liczone). */
export function resourceFields(key, sys) {
  const base = [[`system.resources.${key}.value`, t("Value")]];
  if (key === "strain" && !sys?.caster) base.push(["system.resources.strain.max", t("Max strain")]);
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
