/**
 * Okno „Protokół zasad” (MG): edycja podręcznika — dwie karty obok siebie (Legacy 1.22 / 1.23) — i baner dodatku
 * Wanderer's Almanac pod nimi. Pokazuje się raz w nowym świecie; potem przycisk w Ustawieniach Fallout: Equestria
 * (Narzędzia MG). Istniejące światy dostają bez pytania Legacy 1.22 z Almanachem — grają dalej jak dotąd.
 * Grafiki: assets/protocol/{legacy,core,almanac}.webp (Vince), a do tego czasu zastępcze .svg.
 */
import { t } from "./i18n.mjs";
import { EDITIONS_OPEN, almanacOn, edition } from "./almanac.mjs";

const F = "foe-rpg";
const { ApplicationV2 } = foundry.applications.api;
const esc = s => foundry.utils.escapeHTML(String(s ?? ""));
const IMG = name => `systems/${F}/assets/protocol/${name}`;

export class FoeProtocol extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "foe-protocol",
    classes: ["foe-rpg", "foe-protocol"],
    window: { title: "Rules protocol", icon: "fa-solid fa-book-atlas" },
    position: { width: 960, height: "auto" },
    actions: { pick: FoeProtocol.#onPick, almanac: FoeProtocol.#onAlmanac, save: FoeProtocol.#onSave }
  };

  get title() { return t("Rules protocol"); }

  pick = edition();
  wa = almanacOn();

  async _renderHTML() {
    const card = (id, img, ver, name, desc) => {
      const open = EDITIONS_OPEN.includes(id);
      return `<a class="pc-card ${this.pick === id ? "sel" : ""} ${open ? "" : "locked"}" data-action="pick" data-ed="${id}" ${open ? "" : `aria-disabled="true"`}>
        <span class="pc-radio"></span>${open ? "" : `<span class="pc-tag">${esc(t("SOON"))}</span>`}
        <img class="pc-art" src="${IMG(`${img}.webp`)}" data-fallback="${IMG(`${img}.svg`)}" alt="">
        <span class="pc-body"><span class="pc-ver">${esc(ver)}</span><span class="pc-name">${esc(name)}</span><span class="pc-desc">${esc(desc)}</span>
        ${open ? "" : `<span class="pc-lock">${esc(t("Waiting for the author's consent: the 1.23 rulebook isn't published yet."))}</span>`}</span></a>`;
    };
    return `<p class="pc-sub">${esc(t("The rules for this world (GM). You can change them later in the Fallout: Equestria settings."))}</p>
      <div class="pc-cards">
        ${card("1.22", "legacy", "LEGACY · v1.22", "Stable-Tec: A Brighter Future", t("The pre-war promise. The classic rules of the 1.22 rulebook — a complete base, frozen in time before the megaspells fell."))}
        ${card("1.23", "core", "CORE · v1.23", "Equestrian Wasteland: 200 Years After", t("Reality strikes. The updated 1.23 rules — roll bonuses instead of attribute points and other changes. The window will show what was added, removed and changed."))}
      </div>
      <a class="pc-banner ${this.wa ? "on" : ""}" data-action="almanac" role="switch" aria-checked="${this.wa}">
        <img class="pc-art" src="${IMG("almanac.webp")}" data-fallback="${IMG("almanac.svg")}" alt="">
        <span class="pc-body"><span class="pc-ver">${esc(t("ADD-ON · OUR RULES AND LOOKS"))}</span><span class="pc-name">Wanderer's Almanac</span>
          <span class="pc-desc">${esc(t("The Wanderer's notes: everything we added beyond the rulebook — the PipBuck casing and theme, sheet looks, animations, effects and sounds, and our rules: house rules, Project Horizons options, the hacking minigame, changelings. Off — pure 1.22 rulebook and its character sheet."))}</span></span>
        <span class="pc-toggle"></span></a>
      <footer class="pc-foot"><span>${esc(t("Tools (gaming tables, terminals, phone mode, the PipBuck screen) work either way."))}</span>
        <button type="button" data-action="save"><i class="fa-solid fa-floppy-disk"></i> ${esc(t("Save the protocol"))}</button></footer>`;
  }

  _replaceHTML(result, content) {
    content.innerHTML = result;
    content.querySelectorAll("img[data-fallback]").forEach(img => img.addEventListener("error", () => {
      if (img.src.endsWith(img.dataset.fallback)) return;
      img.src = img.dataset.fallback;
    }, { once: false }));
  }

  static #onPick(ev, el) {
    if (!EDITIONS_OPEN.includes(el.dataset.ed)) return;
    this.pick = el.dataset.ed;
    this.render();
  }

  static #onAlmanac() { this.wa = !this.wa; this.render(); }

  static async #onSave() {
    if (!game.user.isGM) return;
    const changed = this.pick !== edition() || this.wa !== almanacOn();
    await game.settings.set(F, "rulesEdition", this.pick);
    await game.settings.set(F, "almanac", this.wa);
    await game.settings.set(F, "protocolSet", true);
    await this.close();
    if (changed) {
      ui.notifications.info(t("Rules protocol saved. Reloading so everyone gets the new rules and looks."));
      game.socket?.emit?.(`system.${F}`, { kind: "protocol-reload" });
      setTimeout(() => foundry.utils.debouncedReload?.() ?? window.location.reload(), 600);
    }
  }
}

export function openProtocol() {
  if (!game.user.isGM) return ui.notifications.warn(t("Only the GM sets the rules protocol."));
  const open = foundry.applications.instances?.get?.("foe-protocol");
  return open ? open.bringToFront?.() ?? open.render({ force: true }) : new FoeProtocol().render({ force: true });
}

/** Czy świat jest nowy: bez aktorów, scen i dzienników. */
export const isFreshWorld = ({ actors = 0, scenes = 0, journal = 0 } = {}) => !actors && !scenes && !journal;

export function registerProtocol() {
  game.settings.register(F, "rulesEdition", { scope: "world", config: false, type: String, default: "1.22" });
  game.settings.register(F, "almanac", { scope: "world", config: false, type: Boolean, default: true });
  game.settings.register(F, "protocolSet", { scope: "world", config: false, type: Boolean, default: false });
  class Menu extends ApplicationV2 { async render() { openProtocol(); return this; } }
  game.settings.registerMenu(F, "protocolMenu", {
    name: "Rules protocol",
    label: "Open",
    hint: "The rulebook edition (Legacy 1.22; 1.23 later) and the Wanderer's Almanac add-on — our rules and looks beyond the rulebook.",
    icon: "fa-solid fa-book-atlas",
    type: Menu,
    restricted: true
  });
  // bez Wanderer's Almanac: pojazdów nie ma w podręczniku 1.22 — nowych się nie tworzy (istniejące zostają)
  Hooks.on("preCreateActor", (doc, data, options) => {
    if (doc.type !== "vehicle" || almanacOn() || options?.foeAllowVehicle) return;
    ui.notifications.warn(t("Vehicles come with the Wanderer's Almanac add-on (the 1.22 rulebook has no vehicle rules). The GM turns it on in the rules protocol."));
    return false;
  });
  Hooks.once("ready", async () => {
    game.socket?.on?.(`system.${F}`, p => { if (p?.kind === "protocol-reload") window.location.reload(); });
    if (!game.user.isGM || game.settings.get(F, "protocolSet")) return;
    if (game.users.activeGM && !game.users.activeGM.isSelf) return;
    const fresh = isFreshWorld({ actors: game.actors?.size, scenes: game.scenes?.size, journal: game.journal?.size });
    if (!fresh) return game.settings.set(F, "protocolSet", true);   // istniejąca kampania: zostaje jak jest
    openProtocol();
  });
}
