/**
 * Obudowa PipBucka zamiast zwykłego okna karty (tylko z założonym PipBuckiem): ekran z grubą ramką, tabliczka
 * „PIPBUCK-… SERIES · STABLE-TEC” i czerwony przycisk POWER (zamyka kartę) u góry, panel boczny (tarcza RAD z podziałką,
 * tabliczka z modelem), z drugiej strony małe pokrętła BARWA (kolor ekranu) i EFEKT (linie CRT) oraz szczelina na
 * holotaśmy, pod ekranem okrągłe przyciski zakładek; pastelowe paski Stable-Tec, nity, rdza i rysy. Sylwetka urządzenia
 * z wypukłym panelem bocznym i skórzanymi paskami, które wychodzą nad i pod okno; włączanie i wyłączanie ekranu (powerAnim). Rysunek własny według szkicu PipBucka 3000 (inspiracja: jeffk38uk). Lewe albo prawe kopyto —
 * ustawienie gracza („pipbuckHand”). Wskaźniki na tarczy (RAD, skażenie…) — kolejny etap.
 */
import { t } from "./i18n.mjs";
import { devices } from "./skins.mjs";

const F = "foe-rpg";
const esc = s => foundry.utils.escapeHTML(String(s ?? ""));

/** Model z nazwy przedmiotu: „PipBuck 3000” → „3000”, „PipBuck (Golden)” → „Golden”. */
export function pipbuckModel(name) {
  const s = String(name ?? "");
  return s.match(/\b(2000|3000|4000)\b/)?.[1] ?? s.match(/\b(Alpha|Delta|Golden|Velvet)\b/i)?.[1] ?? "3000";
}

/** Tarcza miernika (półkole z podziałką) — wskazówki dojdą w etapie 2. */
const GAUGE = `<svg class="pb-gauge" viewBox="0 0 100 100" aria-hidden="true">
  <circle cx="50" cy="50" r="46" class="pb-g-rim"/><circle cx="50" cy="50" r="40" class="pb-g-face"/>
  ${Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (1 - i / 8); const x1 = 50 + Math.cos(a) * 33, y1 = 58 - Math.sin(a) * 33, x2 = 50 + Math.cos(a) * 38, y2 = 58 - Math.sin(a) * 38; return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" class="pb-g-tick"/>`; }).join("")}
  <path d="M15 58 A35 35 0 0 1 85 58" class="pb-g-arc"/>
  ${[0, 2, 4, 6, 8].map((v, i) => { const a = Math.PI * (1 - i / 4); return `<text x="${(50 + Math.cos(a) * 26).toFixed(1)}" y="${(61 - Math.sin(a) * 26).toFixed(1)}" class="pb-g-num">${v}</text>`; }).join("")}
  <text x="50" y="80" class="pb-g-lbl">RAD</text>
  <line x1="50" y1="58" x2="22" y2="52" class="pb-g-needle"/><circle cx="50" cy="58" r="3.5" class="pb-g-hub"/>
  <circle cx="22" cy="22" r="2.2" class="pb-g-screw"/><circle cx="78" cy="22" r="2.2" class="pb-g-screw"/>
</svg>`;

/** Pokrętło radia: karbowany obwód i znacznik. */
const KNOB = `<svg class="pb-knob" viewBox="0 0 100 100" aria-hidden="true">
  <circle cx="50" cy="50" r="44" class="pb-k-base"/>
  ${Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2; return `<line x1="${(50 + Math.cos(a) * 34).toFixed(1)}" y1="${(50 + Math.sin(a) * 34).toFixed(1)}" x2="${(50 + Math.cos(a) * 42).toFixed(1)}" y2="${(50 + Math.sin(a) * 42).toFixed(1)}" class="pb-k-grip"/>`; }).join("")}
  <circle cx="50" cy="50" r="30" class="pb-k-cap"/><rect x="47" y="22" width="6" height="22" rx="3" class="pb-k-mark"/>
</svg>`;

/** Przyciski zakładek pod ekranem: [zakładka karty, napis]. */
const FOOT_TABS = () => [["main", t("pb|STAT")], ["combat", t("pb|COMBAT")], ["gear", t("pb|ITEMS")], ["magic", t("pb|MAGIC")], ["notes", t("pb|DATA")], ["settings", t("pb|SETUP")]];

/** Części obudowy (HTML): góra (tabliczka, POWER), panel boczny, prawa strona (pokrętła, holotaśmy), przyciski. */
export function casingParts({ model = "3000" } = {}) {
  return {
    top: `<div class="pb-top"><div class="pb-nameplate"><b>${esc(t("PIPBUCK-{m} SERIES", { m: model }))}</b><small>STABLE-TEC</small></div></div>
      <div class="pb-power"><button type="button" class="pb-power-btn" data-pb-power title="${esc(t("Power off (close the sheet)"))}"></button><span>POWER<br>OFF</span></div>`,
    side: `<div class="pb-side">
      <div class="pb-dial">${GAUGE}</div>
      <div class="pb-plate"><b>Pip-Buck</b><small>• ${esc(t("Model {m}", { m: model }))} •</small></div>
      <div class="pb-grille"></div>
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
  const on = !!pip && !document.body.classList.contains("foe-phone");
  el.classList.toggle("pb-casing", on);
  let hand = "left";
  try { hand = game.settings.get(F, "pipbuckHand"); } catch { /* przed init */ }
  el.classList.toggle("pb-mirror", on && hand === "right");
  el.querySelectorAll(":scope > :is(.pb-shell, .pb-glass, .pb-top, .pb-power, .pb-side, .pb-right, .pb-foot)").forEach(n => n.remove());
  if (!on) return;
  const parts = casingParts({ model: pipbuckModel(pip.name) });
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
  el.querySelectorAll(":scope > .pb-foot [data-pb-tab]").forEach(b => {
    b.addEventListener("click", ev => {
      ev.preventDefault();
      try { app.changeTab(b.dataset.pbTab, "primary"); } catch { /* karta bez tej zakładki */ }
      syncCasingTabs(app);
    });
  });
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
