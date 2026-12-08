/**
 * Tapety przerwy — własne obrazy MG na ekranie przerwy (ustawienie świata breakWalls, wyliczenia w break-walls-data.mjs).
 *
 * Każda tapeta: obraz z serwera MG, miejsce okienka „kto wrócił” (klik na podglądzie) i kolor okienka. Obraz zajmuje
 * cały ekran nad paskiem porad, bez podpisu (napis jest zwykle na samej tapecie). Tryb (breakWallMode): same tapety,
 * tapety i slajd radia albo tapety przeplatane z wbudowanymi obrazami.
 * Obrazy NIE są częścią systemu — MG wgrywa je do swojego świata (np. worlds/<świat>/przerwa/), zwłaszcza cudze grafiki.
 */
import { t, N_ } from "./i18n.mjs";
import { cleanWalls, cleanWall, resolveSrc, containRect, REF } from "./break-walls-data.mjs";

const F = "foe-rpg";
const esc = s => foundry.utils.escapeHTML(String(s ?? ""));
const { ApplicationV2, DialogV2 } = foundry.applications.api;

const get = key => { try { return game.settings.get(F, key); } catch { return undefined; } };
export const breakWalls = () => cleanWalls(get("breakWalls"));
export const breakWallMode = () => get("breakWallMode") ?? "only";

/** Slajdy-tapety dla ekranu przerwy. */
export const wallSlides = () => breakWalls().map(w => ({ ...w, wall: true, motif: "wall", src: resolveSrc(w.src, game.world?.id) }));

/** Rozmiar „ducha” okienka na podglądzie (procent obrazu) dla ekranu 1920×1080. */
function ghostSize(nw, nh) {
  const r = containRect(nw, nh, REF.w, REF.h - REF.bar);
  return { w: Math.min(100, (REF.panelW / r.w) * 100), h: Math.min(100, (REF.panelH / r.h) * 100) };
}

export class FoeBreakWallEditor extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "foe-break-walls",
    classes: ["foe-rpg", "foe-break-walls"],
    window: { title: "Break wallpapers", icon: "fa-solid fa-image", resizable: true },
    position: { width: 720, height: 720 },
    actions: {
      add: FoeBreakWallEditor.#onAdd,
      remove: FoeBreakWallEditor.#onRemove,
      up: FoeBreakWallEditor.#onUp,
      browse: FoeBreakWallEditor.#onBrowse,
      json: FoeBreakWallEditor.#onJson,
      save: FoeBreakWallEditor.#onSave
    }
  };

  walls = breakWalls().map(w => ({ ...w }));

  get title() { return t("Break wallpapers"); }

  #read() {
    const el = this.element;
    if (!el) return;
    this.walls = [...el.querySelectorAll(".bw-row")].map(box => {
      const v = n => box.querySelector(`[data-f="${n}"]`);
      return { src: v("src").value, x: Number(v("x").value), y: Number(v("y").value), tint: v("tintOn").checked ? v("tint").value : "" };
    });
  }

  async _renderHTML() {
    const rows = this.walls.map((w, k) => `
      <fieldset class="bw-row" data-k="${k}">
        <div class="bw-view" title="${esc(t("Click where the middle of the “who's back” window should be."))}">
          <img src="${esc(resolveSrc(w.src, game.world?.id))}" alt="" draggable="false">
          <div class="bw-ghost"><span>${esc(t("BREAK"))}</span></div>
        </div>
        <div class="bw-fields">
          <label>${t("Picture")}<span class="bw-path"><input type="text" data-f="src" value="${esc(w.src)}" placeholder="@world/break/compassion.jpg">
            <button type="button" data-action="browse" title="${esc(t("Browse"))}"><i class="fa-solid fa-folder-open"></i></button></span></label>
          <div class="bw-xy"><label>X %<input type="number" data-f="x" min="0" max="100" step="0.5" value="${w.x ?? 85}"></label>
            <label>Y %<input type="number" data-f="y" min="0" max="100" step="0.5" value="${w.y ?? 30}"></label></div>
          <label class="bw-col"><span><input type="checkbox" data-f="tintOn" ${w.tint ? "checked" : ""}> ${t("Window colour to match the picture")}</span>
            <input type="color" data-f="tint" value="${esc(w.tint || "#4dff8a")}"></label>
          <div class="bw-btns">
            ${k ? `<button type="button" data-action="up" title="${esc(t("Move up"))}"><i class="fa-solid fa-arrow-up"></i></button>` : ""}
            <button type="button" data-action="remove"><i class="fa-solid fa-trash"></i> ${t("Remove")}</button></div>
        </div>
      </fieldset>`).join("");
    const modes = { only: t("Only your wallpapers"), radio: t("Your wallpapers and the radio slide"), mix: t("Your wallpapers between the built-in pictures") };
    return `<p class="hint">${t("Your own pictures for the break screen (e.g. quote wallpapers). Upload them to your world (e.g. worlds/your-world/break/) — “@world/” in a path means this world's folder. On each preview click where the “who's back” window should stand, so it doesn't cover the art or the quote. Preview for a 1920×1080 screen; on other screens the window stays at the same spot of the picture.")}</p>
      <label class="bw-mode">${t("What the break shows")} <select data-f="mode">${Object.entries(modes).map(([v, l]) => `<option value="${v}" ${breakWallMode() === v ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></label>
      ${rows || `<p class="empty">${t("No wallpapers yet — the break shows the built-in pictures.")}</p>`}
      <footer class="bw-buttons"><button type="button" data-action="add"><i class="fa-solid fa-plus"></i> ${t("Add a wallpaper")}</button>
        <button type="button" data-action="json"><i class="fa-solid fa-code"></i> ${t("Import / export")}</button>
        <button type="button" data-action="save"><i class="fa-solid fa-floppy-disk"></i> ${t("Save")}</button></footer>`;
  }

  _replaceHTML(result, content) { content.innerHTML = result; }

  _onRender(context, options) {
    super._onRender?.(context, options);
    for (const box of this.element.querySelectorAll(".bw-row")) {
      const v = n => box.querySelector(`[data-f="${n}"]`);
      const view = box.querySelector(".bw-view"), img = view.querySelector("img"), ghost = view.querySelector(".bw-ghost");
      const paint = () => {
        const g = ghostSize(img.naturalWidth || 16, img.naturalHeight || 9);
        view.style.aspectRatio = img.naturalWidth ? `${img.naturalWidth} / ${img.naturalHeight}` : "16 / 9";
        ghost.style.cssText = `width:${g.w}%;height:${g.h}%;left:${Number(v("x").value) - g.w / 2}%;top:${Number(v("y").value) - g.h / 2}%`;
        ghost.style.setProperty("--bw-tint", v("tintOn").checked ? v("tint").value : "var(--pip, #4dff8a)");
      };
      img.addEventListener("load", paint);
      img.addEventListener("error", () => view.classList.add("missing"));
      view.addEventListener("click", ev => {
        const r = img.getBoundingClientRect();
        if (!r.width) return;
        v("x").value = Math.round(((ev.clientX - r.left) / r.width) * 1000) / 10;
        v("y").value = Math.round(((ev.clientY - r.top) / r.height) * 1000) / 10;
        paint();
      });
      box.addEventListener("input", paint);
      box.addEventListener("change", ev => {
        if (ev.target.dataset.f === "src") { view.classList.remove("missing"); img.src = resolveSrc(ev.target.value, game.world?.id); }
        paint();
      });
      paint();
    }
  }

  static #onAdd() { this.#read(); this.walls.push({ src: "", x: 85, y: 30, tint: "" }); this.render(); }

  static #onRemove(event, target) {
    this.#read();
    this.walls.splice(Number(target.closest(".bw-row")?.dataset.k), 1);
    this.render();
  }

  static #onUp(event, target) {
    this.#read();
    const k = Number(target.closest(".bw-row")?.dataset.k);
    if (k > 0) [this.walls[k - 1], this.walls[k]] = [this.walls[k], this.walls[k - 1]];
    this.render();
  }

  static #onBrowse(event, target) {
    const input = target.closest(".bw-path").querySelector("input");
    const FP = foundry.applications.apps?.FilePicker?.implementation ?? globalThis.FilePicker;
    new FP({ type: "image", current: resolveSrc(input.value, game.world?.id), callback: path => {
      input.value = path;
      input.dispatchEvent(new Event("change", { bubbles: true }));
    } }).browse();
  }

  /** Lista jako JSON: do skopiowania (np. do innego świata) albo wklejenia gotowych ustawień. */
  static async #onJson() {
    this.#read();
    const text = JSON.stringify(cleanWalls(this.walls), null, 1);
    const out = await DialogV2.prompt({
      window: { title: t("Import / export") }, position: { width: 560 }, rejectClose: false,
      content: `<p class="hint">${esc(t("Copy this list to use it in another world, or paste a list here and press OK."))}</p>
        <textarea name="json" rows="14" style="width:100%;font-family:monospace">${esc(text)}</textarea>`,
      ok: { label: "OK", callback: (ev, button) => button.form.elements.json.value }
    });
    if (out == null || out.trim() === text) return;
    try {
      const list = cleanWalls(JSON.parse(out));
      this.walls = list;
      this.render();
    } catch { ui.notifications.warn(t("That is not a valid list.")); }
  }

  static async #onSave() {
    this.#read();
    const clean = this.walls.map(cleanWall);
    if (clean.some(w => !w)) return ui.notifications.warn(t("Every wallpaper needs a picture."));
    await game.settings.set(F, "breakWalls", clean);
    const mode = this.element.querySelector('[data-f="mode"]')?.value;
    if (mode) await game.settings.set(F, "breakWallMode", mode);
    ui.notifications.info(t("Break wallpapers saved: {n}.", { n: clean.length }));
    this.close();
  }
}

export function openBreakWallEditor() {
  if (!game.user.isGM) return;
  const open = foundry.applications.instances?.get?.("foe-break-walls");
  return open ? open.bringToFront?.() ?? open.render({ force: true }) : new FoeBreakWallEditor().render({ force: true });
}

export function registerBreakWalls(onChange) {
  game.settings.register(F, "breakWalls", { scope: "world", config: false, type: Array, default: [], onChange });
  game.settings.register(F, "breakWallMode", {
    name: "Break: your wallpapers",
    hint: "When you add your own break wallpapers (GM tools → Break wallpapers): show only them, them and the radio slide, or mix them with the built-in pictures.",
    scope: "world", config: true, type: String, default: "only", onChange,
    choices: { only: N_("Only your wallpapers"), radio: N_("Your wallpapers and the radio slide"), mix: N_("Your wallpapers between the built-in pictures") }
  });
  class Menu extends ApplicationV2 { async render() { openBreakWallEditor(); return this; } }
  game.settings.registerMenu(F, "breakWallsMenu", {
    name: "Break wallpapers",
    label: "Open the editor",
    hint: "Your own pictures for the break screen (e.g. quote wallpapers), each with its own spot for the “who's back” window.",
    icon: "fa-solid fa-image",
    type: Menu,
    restricted: true
  });
}
