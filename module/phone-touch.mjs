/**
 * Tryb telefonu, etap A: mapa pod palec (pomysły jak w Touch VTT, kod własny).
 *  - dwa palce: szczypanie przybliża, przesunięcie przesuwa mapę (zdarzenia tych palców nie trafiają do Foundry);
 *  - jeden palec: jak mysz (Foundry: przeciąganie tokenu, zaznaczanie, linijka);
 *  - przytrzymanie palca na tokenie (0,5 s): menu tokenu (HUD), czyli prawy przycisk myszy;
 *  - panel na mapie zamiast klawiatury: wybór / cel / linijka, „zaznacz wiele” (zamiast Shift), środek na mojej postaci, + / −.
 * Włączone tylko w trybie telefonu; przy włączonym module Touch VTT gesty zostają jemu.
 * Logika gestów (TouchGestures) nie zna Foundry — dostaje „gospodarza” z funkcjami, więc da się ją testować bez gry.
 */
import { t } from "./i18n.mjs";

const F = "foe-rpg";
export const LONG_PRESS_MS = 500;
export const TAP_SLOP = 12;           // px — palec, który przesunął się dalej, nie jest stuknięciem ani przytrzymaniem

/** Widok po szczypnięciu: punkt świata spod środka palców (anchor) zostaje pod nowym środkiem palców. */
export function pinchView({ anchor, scale0, dist0, dist, mid, screen, minScale = 0.1, maxScale = 3 }) {
  const ratio = dist0 > 0 ? dist / dist0 : 1;
  const scale = Math.min(maxScale, Math.max(minScale, scale0 * ratio));
  return {
    scale,
    x: anchor.x - (mid.x - screen.x / 2) / scale,
    y: anchor.y - (mid.y - screen.y / 2) / scale
  };
}

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const midpoint = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

/**
 * Maszyna gestów. host:
 *  enabled() — czy działać; mode() — "select" | "multi" (tryb „zaznacz wiele”);
 *  toWorld({x,y}) → {x,y}; view() → {x, y, scale}; pan({x,y,scale}); screen() → {x, y} (rozmiar okna);
 *  tokenAt({x,y} świata) → token | null; openHud(token); toggleControl(token); cancelPointer(ev) — przerwij to, co Foundry zaczął;
 *  setTimeout/clearTimeout (do testów).
 * Metody on*(ev) zwracają true, gdy zdarzenie trzeba zatrzymać (nie oddawać Foundry).
 */
export class TouchGestures {
  constructor(host) {
    this.host = host;
    this.pts = new Map();        // pointerId → {x, y, x0, y0, t0}
    this.blocked = new Set();    // palce, których zdarzenia nie idą do Foundry aż do podniesienia
    this.pinch = null;
    this.press = null;           // {id, timer}
  }

  _clearPress() {
    if (this.press) { (this.host.clearTimeout ?? clearTimeout)(this.press.timer); this.press = null; }
  }

  onDown(ev) {
    if (ev.pointerType !== "touch" || !this.host.enabled()) return false;
    const p = { x: ev.clientX, y: ev.clientY, x0: ev.clientX, y0: ev.clientY };
    this.pts.set(ev.pointerId, p);
    if (this.pts.size === 2) {
      // drugi palec: koniec tego, co zaczął pierwszy; od teraz oba palce należą do gestu
      this._clearPress();
      const [[idA, a], [idB, b]] = [...this.pts];
      const first = idA === ev.pointerId ? idB : idA;
      if (!this.blocked.has(first)) this.host.cancelPointer?.({ pointerId: first, clientX: (first === idA ? a : b).x, clientY: (first === idA ? a : b).y });
      this.blocked.add(idA); this.blocked.add(idB);
      const v = this.host.view();
      const mid = midpoint(a, b);
      this.pinch = { anchor: this.host.toWorld(mid), scale0: v.scale, dist0: dist(a, b) };
      return true;
    }
    if (this.pts.size > 2) { this.blocked.add(ev.pointerId); return true; }
    // jeden palec: w trybie „zaznacz wiele” stuknięcie w token przełącza jego zaznaczenie
    const world = this.host.toWorld(p);
    const token = this.host.tokenAt(world);
    if (this.host.mode() === "multi" && token) {
      this.blocked.add(ev.pointerId);
      p.multi = token;
      return true;
    }
    if (token) {
      const id = ev.pointerId;
      const timer = (this.host.setTimeout ?? setTimeout)(() => {
        if (!this.press || this.press.id !== id) return;
        this.press = null;
        const cur = this.pts.get(id);
        if (!cur || dist(cur, { x: cur.x0, y: cur.y0 }) > TAP_SLOP) return;
        this.host.cancelPointer?.({ pointerId: id, clientX: cur.x, clientY: cur.y });
        this.blocked.add(id);
        this.host.openHud(token);
      }, LONG_PRESS_MS);
      this.press = { id, timer };
    }
    return false;
  }

  onMove(ev) {
    if (ev.pointerType !== "touch") return false;
    const p = this.pts.get(ev.pointerId);
    if (!p) return false;
    p.x = ev.clientX; p.y = ev.clientY;
    if (this.press?.id === ev.pointerId && dist(p, { x: p.x0, y: p.y0 }) > TAP_SLOP) this._clearPress();
    if (this.pinch && this.pts.size >= 2) {
      const [a, b] = [...this.pts.values()];
      const lim = this.host.zoomLimits?.() ?? {};
      this.host.pan(pinchView({ ...this.pinch, dist: dist(a, b), mid: midpoint(a, b), screen: this.host.screen(), minScale: lim.min, maxScale: lim.max }));
    }
    return this.blocked.has(ev.pointerId);
  }

  onUp(ev) {
    if (ev.pointerType !== "touch") return false;
    const p = this.pts.get(ev.pointerId);
    this.pts.delete(ev.pointerId);
    if (this.press?.id === ev.pointerId) this._clearPress();
    if (p?.multi && ev.type === "pointerup" && dist(p, { x: p.x0, y: p.y0 }) <= TAP_SLOP) this.host.toggleControl(p.multi);
    if (this.pts.size < 2) this.pinch = null;
    const block = this.blocked.has(ev.pointerId);
    this.blocked.delete(ev.pointerId);
    return block;
  }
}

/* ------------------------------------------------------------------ Foundry ------------------------------------------------------------------ */

const isPhone = () => document.body.classList.contains("foe-phone");
const touchVtt = () => !!game.modules?.get?.("touch-vtt")?.active;
let multi = false;

function board() { return document.getElementById("board") ?? document.querySelector("canvas#board"); }

function toWorld(pt) {
  try {
    if (canvas.canvasCoordinatesFromClient) return canvas.canvasCoordinatesFromClient(pt);
    return canvas.stage.worldTransform.applyInverse(new PIXI.Point(pt.x, pt.y));
  } catch { return { x: 0, y: 0 }; }
}

function tokenAt(pt) {
  const list = canvas?.tokens?.placeables ?? [];
  for (let i = list.length - 1; i >= 0; i--) {
    const tk = list[i];
    if (!tk.visible || tk.document?.hidden && !game.user.isGM) continue;
    if (tk.bounds?.contains?.(pt.x, pt.y)) return tk;
  }
  return null;
}

function openHud(token) {
  const hud = canvas.tokens?.hud ?? canvas.hud?.token;
  if (!hud) return;
  if (!token.controlled && token.isOwner) token.control({ releaseOthers: !multi });
  if (hud.object === token && hud.rendered !== false) return hud.close?.() ?? hud.clear?.();
  hud.bind(token);
}

function toggleControl(token) {
  if (!token.isOwner && !game.user.isGM) return;
  if (token.controlled) token.release(); else token.control({ releaseOthers: false });
}

/** Przerwij gest, który Foundry zaczął pierwszym palcem (np. przeciąganie tokenu albo prostokąt zaznaczenia). */
function cancelPointer({ pointerId, clientX, clientY }) {
  const el = board();
  if (!el) return;
  const init = { pointerId, pointerType: "touch", isPrimary: true, bubbles: true, cancelable: true, clientX, clientY, button: 0, buttons: 0 };
  try {
    el.dispatchEvent(new PointerEvent("pointerup", init));
    el.dispatchEvent(new PointerEvent("pointercancel", init));
  } catch { /* stara przeglądarka */ }
}

function makeHost() {
  return {
    enabled: () => isPhone() && !touchVtt() && !!canvas?.ready && document.body.dataset.foePhoneView === "map",
    mode: () => (multi ? "multi" : "select"),
    toWorld,
    view: () => ({ x: canvas.stage.pivot.x, y: canvas.stage.pivot.y, scale: canvas.stage.scale.x }),
    pan: v => canvas.pan(v),
    screen: () => ({ x: window.innerWidth, y: window.innerHeight }),
    zoomLimits: () => ({ min: CONFIG.Canvas?.minZoom ?? 0.1, max: CONFIG.Canvas?.maxZoom ?? 3 }),
    tokenAt, openHud, toggleControl, cancelPointer
  };
}

/** Zdarzenia palców łapiemy na oknie w fazie przechwytywania — zanim dostanie je Foundry (PIXI). */
function installGestures() {
  const g = new TouchGestures(makeHost());
  const onBoard = ev => ev.target === board();
  const stop = ev => { ev.preventDefault(); ev.stopPropagation(); ev.stopImmediatePropagation(); };
  window.addEventListener("pointerdown", ev => {
    if (!ev.isTrusted || !onBoard(ev)) return;
    if (g.onDown(ev)) return stop(ev);
    // palec nie „najeżdża” na token jak mysz — Foundry dostaje najpierw ruch w to miejsce, żeby token wiedział, że jest pod palcem
    if (ev.pointerType === "touch" && g.host.enabled()) {
      try { ev.target.dispatchEvent(new PointerEvent("pointermove", { pointerId: ev.pointerId, pointerType: "touch", isPrimary: ev.isPrimary, bubbles: true, cancelable: true, clientX: ev.clientX, clientY: ev.clientY, button: -1, buttons: 0 })); } catch { /* stara przeglądarka */ }
    }
  }, { capture: true, passive: false });
  window.addEventListener("pointermove", ev => { if (ev.isTrusted && g.onMove(ev)) stop(ev); }, { capture: true, passive: false });
  for (const type of ["pointerup", "pointercancel"]) window.addEventListener(type, ev => { if (ev.isTrusted && g.onUp(ev)) stop(ev); }, { capture: true, passive: false });
  // przeglądarka nie przybliża całej strony ani nie pokazuje menu po przytrzymaniu
  window.addEventListener("contextmenu", ev => { if (isPhone() && onBoard(ev)) ev.preventDefault(); }, { capture: true });
  return g;
}

/* ------------------------------------------------------------ panel na mapie ------------------------------------------------------------ */

let panel = null;

function activateTool(control, tool) {
  try {
    if (ui.controls?.activate) return ui.controls.activate({ control, tool });
  } catch { /* inna wersja Foundry */ }
  document.querySelector(`#scene-controls [data-control="${control}"]`)?.click();
  setTimeout(() => document.querySelector(`#scene-controls [data-tool="${tool}"]`)?.click(), 50);
}

const currentTool = () => ui.controls?.tool?.name ?? ui.controls?.activeTool ?? ui.controls?.tool ?? "";

function myToken() {
  const own = canvas.tokens?.controlled?.[0];
  if (own) return own;
  const actor = game.user.character;
  return actor?.getActiveTokens?.()?.[0] ?? canvas.tokens?.placeables?.find(t => t.isOwner && t.actor?.type === "character") ?? null;
}

function syncPanel() {
  if (!panel) return;
  const tool = String(currentTool());
  panel.querySelectorAll("[data-tool]").forEach(b => b.classList.toggle("active", b.dataset.tool === tool && !multi));
  panel.querySelector('[data-pa="multi"]')?.classList.toggle("active", multi);
}

function buildPanel() {
  if (panel) return panel;
  panel = document.createElement("div");
  panel.id = "foe-touch-panel";
  const b = (attr, icon, title) => `<button type="button" ${attr} title="${title}" aria-label="${title}"><i class="fa-solid ${icon}"></i></button>`;
  panel.innerHTML =
    b('data-tool="select"', "fa-hand-pointer", t("Select and move")) +
    b('data-tool="target"', "fa-bullseye", t("Target: tap a token")) +
    b('data-tool="ruler"', "fa-ruler", t("Ruler")) +
    b('data-pa="multi"', "fa-object-group", t("Select many (instead of Shift)")) +
    `<span class="sep"></span>` +
    b('data-pa="center"', "fa-crosshairs", t("Center on my character")) +
    b('data-pa="in"', "fa-plus", t("Zoom in")) +
    b('data-pa="out"', "fa-minus", t("Zoom out"));
  panel.addEventListener("click", ev => {
    const btn = ev.target.closest("button");
    if (!btn) return;
    ev.preventDefault();
    if (btn.dataset.tool) { multi = false; activateTool("tokens", btn.dataset.tool); }
    const a = btn.dataset.pa;
    if (a === "multi") { multi = !multi; if (multi) activateTool("tokens", "select"); }
    else if (a === "center") {
      const tk = myToken();
      if (tk) canvas.animatePan({ x: tk.center.x, y: tk.center.y, duration: 250 });
      else ui.notifications.info(t("No token of your character on this scene."));
    } else if (a === "in" || a === "out") {
      const s = canvas.stage.scale.x * (a === "in" ? 1.3 : 1 / 1.3);
      canvas.animatePan({ scale: s, duration: 150 });
    }
    setTimeout(syncPanel, 80);
  });
  document.body.append(panel);
  syncPanel();
  return panel;
}

export function registerPhoneTouch() {
  game.settings.register(F, "phoneTouch", {
    name: "Touch on the map (phone mode)",
    hint: "Two fingers zoom and move the map, holding a finger on a token opens its menu, and a panel on the map replaces the keyboard. Off when the Touch VTT module is active.",
    scope: "client", config: true, type: Boolean, default: true
  });
  const on = () => { try { return game.settings.get(F, "phoneTouch"); } catch { return true; } };
  // gesty: rejestrujemy od razu (przed płótnem Foundry), działają tylko w trybie telefonu na widoku MAPA
  // błąd tutaj nie może zatrzymać startu systemu
  try {
    if (typeof window?.addEventListener === "function") {
      const g = installGestures();
      const enabled = g.host.enabled;
      g.host.enabled = () => on() && enabled();
    }
  } catch (err) { console.warn(`${F} | phone touch`, err); }
  Hooks.once("ready", () => {
    if (!on() || typeof document?.createElement !== "function") return;
    buildPanel();
    Hooks.on("renderSceneControls", () => syncPanel());
    Hooks.on("controlToken", () => syncPanel());
  });
}
