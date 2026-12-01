/**
 * Ekran WWW w stylu PipBucka: okno z dowolną stroną (np. własna strona na GitHub Pages z planszą, licznikiem,
 * mapą świata) — jak źródło „Przeglądarka” w OBS. MG otwiera ją u siebie albo pokazuje wszystkim graczom
 * (gniazdo systemu), zapisuje ulubione strony na liście świata i zamyka ją u wszystkich.
 * Uwaga: strona musi pozwalać na osadzanie (bez X-Frame-Options / frame-ancestors) i być pod https.
 */
import { t } from "./i18n.mjs";
import { SOCKET } from "./give.mjs";

const F = "foe-rpg";
const { ApplicationV2, DialogV2 } = foundry.applications.api;
const esc = s => foundry.utils.escapeHTML(String(s ?? ""));

/** Adres do pokazania: https://… albo ścieżka na serwerze Foundry; null — niebezpieczny albo pusty. */
export function cleanUrl(raw) {
  const s = String(raw ?? "").trim();
  if (!s) return null;
  if (/^(javascript|data|vbscript|file):/i.test(s)) return null;
  if (/^https?:\/\//i.test(s)) return s;
  if (/^[\w.-]+\.[a-z]{2,}(\/|$)/i.test(s)) return `https://${s}`;    // „v-cancrosa.github.io/plansza”
  return s.replace(/^\/+/, "");                                       // plik na serwerze („worlds/…/plansza.html”)
}

/** Czy przeglądarka zablokuje stronę http w świecie na https (mieszana zawartość). */
export const mixedContent = (url, pageProtocol = globalThis.location?.protocol) => pageProtocol === "https:" && /^http:\/\//i.test(url);

export class FoeWebScreen extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    classes: ["foe-rpg", "foe-webscreen"],
    window: { title: "PipBuck screen", icon: "fa-solid fa-display", resizable: true },
    position: { width: 960, height: 640 }
  };

  /** Otwarte ekrany według adresu (MG zamyka je u wszystkich). */
  static open = new Map();

  constructor({ url, title = "", shared = false } = {}, options = {}) {
    super({ ...options, id: `foe-webscreen-${foundry.utils.randomID(6)}` });
    this.url = url;
    this.screenTitle = title;
    this.shared = shared;
  }

  get title() { return this.screenTitle || t("PipBuck screen"); }

  async _renderHTML() {
    const gm = game.user.isGM;
    const mixed = mixedContent(this.url);
    return `<div class="ws-bar"><span class="ws-name">PIPBUCK // ${esc(this.screenTitle || t("EXTERNAL SCREEN"))}</span>
        <span class="ws-url" title="${esc(this.url)}">${esc(this.url)}</span>
        <button type="button" data-ws="reload" title="${esc(t("Reload the page"))}"><i class="fa-solid fa-rotate-right"></i></button>
        <a data-ws="tab" href="${esc(this.url)}" target="_blank" rel="noopener noreferrer" title="${esc(t("Open in a new browser tab"))}"><i class="fa-solid fa-up-right-from-square"></i></a>
        ${gm ? `<button type="button" data-ws="share" title="${esc(t("Show to all players"))}"><i class="fa-solid fa-tower-broadcast"></i></button>
        <button type="button" data-ws="unshare" title="${esc(t("Close it for all players"))}"><i class="fa-solid fa-power-off"></i></button>
        <button type="button" data-ws="save" title="${esc(t("Save to the list of screens"))}"><i class="fa-solid fa-floppy-disk"></i></button>` : ""}</div>
      <div class="ws-frame">
        ${mixed ? `<p class="ws-warn">${esc(t("This page uses http — the browser blocks it inside Foundry on https. Use the https address."))}</p>` : ""}
        <iframe src="${esc(this.url)}" referrerpolicy="no-referrer" allow="fullscreen; autoplay" sandbox="allow-scripts allow-same-origin allow-forms allow-popups"></iframe>
      </div>
      <p class="ws-hint">${esc(t("Empty screen? The site does not allow being shown inside another page (common for big services) — open it in a new tab, or use your own page, e.g. on GitHub Pages."))}</p>`;
  }

  _replaceHTML(result, content) { content.innerHTML = result; }

  _onRender(context, options) {
    super._onRender?.(context, options);
    FoeWebScreen.open.set(this.url, this);
    const root = this.element;
    if (root.dataset.wired) return;
    root.dataset.wired = "1";
    root.addEventListener("click", ev => {
      const b = ev.target.closest("[data-ws]");
      if (!b) return;
      const act = b.dataset.ws;
      if (act === "tab") return;
      ev.preventDefault();
      if (act === "reload") { const f = root.querySelector("iframe"); if (f) f.src = this.url; }
      else if (act === "share") shareScreen(this.url, this.screenTitle);
      else if (act === "unshare") closeShared(this.url);
      else if (act === "save") saveScreen(this.url, this.screenTitle);
    });
  }

  async close(options) {
    FoeWebScreen.open.delete(this.url);
    return super.close(options);
  }
}

/** Otwórz ekran u siebie (albo pokaż już otwarty). */
export function openScreen(url, title = "", { shared = false } = {}) {
  const u = cleanUrl(url);
  if (!u) return ui.notifications.warn(t("Type the address of the page (https://…)."));
  const had = FoeWebScreen.open.get(u);
  if (had) return had.render({ force: true }).then(() => had.bringToFront?.());
  return new FoeWebScreen({ url: u, title, shared }).render({ force: true });
}

/** MG: pokaż ekran wszystkim graczom (i sobie). */
export function shareScreen(url, title = "") {
  if (!game.user.isGM) return;
  const u = cleanUrl(url);
  if (!u) return;
  game.socket.emit(SOCKET, { kind: "webscreen-open", url: u, title });
  openScreen(u, title, { shared: true });
  ui.notifications.info(t("Screen shown to the players: {name}", { name: title || u }));
}

/** MG: zamknij ekran u wszystkich. */
export function closeShared(url) {
  if (!game.user.isGM) return;
  game.socket.emit(SOCKET, { kind: "webscreen-close", url });
  FoeWebScreen.open.get(url)?.close();
}

const saved = () => {
  try { return foundry.utils.deepClone(game.settings.get(F, "webScreens") ?? []); } catch { return []; }
};

async function saveScreen(url, title) {
  if (!game.user.isGM) return;
  const name = title || url;
  const list = saved().filter(s => s.url !== url);
  list.push({ url, title: name });
  await game.settings.set(F, "webScreens", list);
  ui.notifications.info(t("Saved to the list of screens: {name}", { name }));
}

/** MG: okno wyboru — zapisane ekrany i nowy adres; otwórz u siebie albo pokaż wszystkim. */
export async function screenPicker() {
  if (!game.user.isGM) return ui.notifications.warn(t("Only the GM shows screens to the players."));
  const list = saved();
  const content = `<div class="foe-dialog foe-ws-pick">
    ${list.length ? `<label class="mod-row">${t("Saved screens")} <select name="pick"><option value="">${t("— new address —")}</option>${list.map((s, i) => `<option value="${i}">${esc(s.title)}</option>`).join("")}</select></label>` : ""}
    <label class="mod-row">${t("Address")} <input type="text" name="url" placeholder="https://v-cancrosa.github.io/…"></label>
    <label class="mod-row">${t("Name on the screen")} <input type="text" name="title" placeholder="${esc(t("e.g. Stable 69 board"))}"></label>
    ${list.length ? `<label class="mod-row"><input type="checkbox" name="forget"> ${t("Remove the chosen screen from the list")}</label>` : ""}
    <p class="hint">${t("The page must be on https and allow being shown inside another page. Your own pages (e.g. GitHub Pages) work best — like a browser source in OBS.")}</p>
  </div>`;
  const read = (btn) => {
    const f = btn.form.elements;
    const pick = f.pick?.value ? list[Number(f.pick.value)] : null;
    return { url: f.url.value.trim() || pick?.url || "", title: f.title.value.trim() || pick?.title || "", pick, forget: !!f.forget?.checked };
  };
  const r = await DialogV2.wait({
    window: { title: t("PipBuck screen") }, classes: ["foe-rpg", "foe-roll-dialog"], position: { width: 460 }, content, rejectClose: false,
    buttons: [
      { action: "share", label: t("Show to everyone"), icon: "fa-solid fa-tower-broadcast", default: true, callback: (ev, btn) => ({ act: "share", ...read(btn) }) },
      { action: "me", label: t("Only for me"), icon: "fa-solid fa-eye", callback: (ev, btn) => ({ act: "me", ...read(btn) }) }
    ]
  });
  if (!r) return;
  if (r.forget && r.pick) {
    await game.settings.set(F, "webScreens", list.filter(s => s !== r.pick));
    return ui.notifications.info(t("Removed from the list: {name}", { name: r.pick.title }));
  }
  if (r.act === "share") return shareScreen(r.url, r.title);
  return openScreen(r.url, r.title);
}

export function registerWebScreen() {
  game.settings.register(F, "webScreens", { scope: "world", config: false, type: Array, default: [] });
  Hooks.on("getSceneControlButtons", controls => {
    if (!game.user?.isGM) return;
    const legacy = Array.isArray(controls);
    const tool = { name: "foeWebScreen", title: t("PipBuck screen (web page)"), icon: "fa-solid fa-display", button: true, visible: true, order: 98,
      ...(legacy ? { onClick: () => screenPicker() } : { onChange: () => screenPicker() }) };
    const notes = legacy ? controls.find(c => c.name === "notes") : controls.notes;
    if (!notes) return;
    if (Array.isArray(notes.tools)) notes.tools.push(tool); else notes.tools.foeWebScreen = tool;
  });
  Hooks.once("ready", () => {
    game.socket.on(SOCKET, p => {
      if (p?.kind === "webscreen-open" && !game.user.isGM) openScreen(p.url, p.title, { shared: true });
      else if (p?.kind === "webscreen-close") FoeWebScreen.open.get(cleanUrl(p.url))?.close();
    });
  });
}
