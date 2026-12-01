/**
 * Tryb telefonu (etap 1): na wąskim ekranie dotykowym Foundry dostaje pasek PipBucka na dole z czterema widokami —
 * MAPA (sama scena), KARTA (okna na cały ekran, najpierw karta własnej postaci), CZAT (czat na cały ekran) i WIĘCEJ
 * (pasek boczny Foundry: walka, dzienniki, aktorzy, ustawienia). Większe przyciski pod palec, pola tekstowe 16 px
 * (iPhone nie przybliża), bez ostrzeżenia Foundry o „za małej rozdzielczości”, bez obudowy PipBucka (za szeroka).
 * Ustawienie gracza „Tryb telefonu”: automatycznie / zawsze / nigdy. Style: styles/phone.css.
 */
import { t } from "./i18n.mjs";

const F = "foe-rpg";
const VIEWS = ["map", "sheet", "chat", "more"];
const get = (k, d) => { try { return game.settings.get(F, k); } catch { return d; } };

/** Czy to telefon: ekran dotykowy i wąski (w pionie) albo niski (w poziomie). Czysta funkcja — do testów. */
export function looksLikePhone({ width, height, coarse }) {
  if (!coarse) return false;
  const short = Math.min(width, height), long = Math.max(width, height);
  // telefon: krótki bok do 600 px; „wersja na komputer” w Chrome (np. 847×1685) — wydłużony ekran do 900 px
  return short <= 600 || (short <= 900 && long / short >= 1.6);
}

/** Tryb telefonu włączony? mode — ustawienie gracza, env — wymiary i rodzaj wskaźnika. */
export function phoneOn(mode, env) {
  if (mode === "always") return true;
  if (mode === "never") return false;
  return looksLikePhone(env);
}

const env = () => ({
  width: window.innerWidth, height: window.innerHeight,
  coarse: !!window.matchMedia?.("(pointer: coarse)").matches
});
export const isPhone = () => document.body.classList.contains("foe-phone");

let bar = null;

function setView(view) {
  if (!VIEWS.includes(view)) view = "map";
  document.body.dataset.foePhoneView = view;
  bar?.querySelectorAll("[data-view]").forEach(b => b.classList.toggle("active", b.dataset.view === view));
  if (view === "chat" || view === "more") {
    try {
      if (ui.sidebar?.expand) ui.sidebar.expand(); else ui.sidebar?.toggleExpanded?.(true);
      if (view === "chat") ui.sidebar?.changeTab?.("chat", "primary");
    } catch (err) { console.warn(`${F} | phone sidebar`, err); }
  }
}

/** KARTA: karta własnej postaci (gracz), zaznaczonego tokenu (MG) albo lista aktorów. */
function openSheet() {
  setView("sheet");
  const actor = game.user.character ?? canvas?.tokens?.controlled?.[0]?.actor ?? null;
  const open = [...(foundry.applications.instances?.values?.() ?? [])].some(a => a.rendered && a.element?.offsetParent !== null && !a.element.classList.contains("dialog"));
  if (actor) return actor.sheet?.render(true);
  if (!open) {
    setView("more");
    try { ui.sidebar?.changeTab?.("actors", "primary"); } catch { /* starsze Foundry */ }
  }
  return null;
}

function buildBar() {
  if (bar) return bar;
  bar = document.createElement("nav");
  bar.id = "foe-phone-bar";
  bar.setAttribute("aria-label", t("Phone mode"));
  const btn = (view, icon, label) => `<button type="button" data-view="${view}"><i class="fa-solid ${icon}"></i><span>${label}</span></button>`;
  bar.innerHTML = btn("map", "fa-map", t("phone|MAP")) + btn("sheet", "fa-id-card", t("phone|SHEET")) + btn("chat", "fa-comments", t("phone|CHAT")) + btn("more", "fa-bars", t("phone|MORE"));
  bar.addEventListener("click", ev => {
    const b = ev.target.closest("[data-view]");
    if (!b) return;
    ev.preventDefault();
    if (b.dataset.view === "sheet") openSheet(); else setView(b.dataset.view);
  });
  document.body.append(bar);
  return bar;
}

/** Ostrzeżenie Foundry o małej rozdzielczości — na telefonie zbędne (system się dostosowuje). */
function hideLowResWarning() {
  let text = "";
  try { text = game.i18n.localize("ERROR.LowResolution"); } catch { /* brak klucza */ }
  const strip = root => root?.querySelectorAll?.(".notification").forEach(n => {
    const txt = n.textContent;
    if ((text && text !== "ERROR.LowResolution" && txt.includes(text.slice(0, 40))) || /1024\s*px|window dimensions|resolution|rozdzielczo|wymiar/i.test(txt)) n.remove();
  });
  const box = document.getElementById("notifications");
  strip(box);
  if (box && !box.dataset.foePhoneWatch) {
    box.dataset.foePhoneWatch = "1";
    new MutationObserver(() => { if (isPhone()) strip(box); }).observe(box, { childList: true });
  }
}

/** Włącz albo wyłącz tryb telefonu według ustawienia i ekranu. */
export function applyPhoneMode() {
  const on = phoneOn(get("phoneMode", "auto"), env());
  const was = isPhone();
  document.body.classList.toggle("foe-phone", on);
  document.body.dataset.foeOrient = window.innerWidth > window.innerHeight ? "landscape" : "portrait";
  if (on) {
    buildBar();
    if (!document.body.dataset.foePhoneView) setView("map");
    hideLowResWarning();
  }
  if (was !== on) {
    // karty postaci: obudowa PipBucka włącza się / wyłącza
    for (const app of foundry.applications.instances?.values?.() ?? []) if (app.document?.documentName === "Actor" && app.rendered) app.render();
  }
}

export function registerPhoneMode() {
  game.settings.register(F, "phoneMode", {
    name: "Phone mode",
    hint: "On a phone: a PipBuck bar at the bottom (map, sheet, chat, more), windows on the whole screen and bigger buttons. Automatic — on narrow touch screens. Only on your screen.",
    scope: "client", config: true, type: String, default: "auto",
    choices: { auto: "Automatic", always: "Always", never: "Never" },
    onChange: () => applyPhoneMode()
  });
  Hooks.once("ready", () => {
    applyPhoneMode();
    let tm = null;
    window.addEventListener("resize", () => { clearTimeout(tm); tm = setTimeout(applyPhoneMode, 200); });
  });
  // nowe okno (karta, dziennik, rzut…) na telefonie — pokaż widok okien
  const toWindows = app => {
    if (!isPhone() || app?.element?.classList?.contains?.("dialog")) return;
    if (document.body.dataset.foePhoneView !== "sheet") setView("sheet");
  };
  Hooks.on("renderApplicationV2", app => {
    if (!isPhone() || !app?.element || app.element.id === "sidebar" || app === ui.sidebar) return;
    if (!app.element.classList.contains("application") || app.element.closest("#sidebar, #interface")) return;
    if (!app._foePhoneSeen) { app._foePhoneSeen = true; toWindows(app); }
  });
}
