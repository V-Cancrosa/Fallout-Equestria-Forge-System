/**
 * Okno „Protokół zasad” (MG): edycja podręcznika — dwie karty obok siebie (Legacy 1.22 / 1.23) — i baner dodatku
 * Wanderer's Almanac pod nimi. Pokazuje się raz w nowym świecie (wybrana 1.23); potem przycisk w Ustawieniach
 * Fallout: Equestria (Narzędzia MG). Istniejące światy zostają przy tym, co mają (bez zapisu — Legacy 1.22).
 * Grafiki: assets/protocol/{legacy,core,almanac}.webp (Vince), a do tego czasu zastępcze .svg.
 */
import { t } from "./i18n.mjs";
import { EDITIONS_OPEN, EDITION_NEW_WORLD, almanacOn, rulesOn, edition } from "./almanac.mjs";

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
    actions: { pick: FoeProtocol.#onPick, almanac: FoeProtocol.#onAlmanac, save: FoeProtocol.#onSave, unlock: FoeProtocol.#onUnlock }
  };

  get title() { return t("Rules protocol"); }

  pick = edition();
  wa = almanacOn() || rulesOn();
  /** Edycja zapisana w świecie na stałe: drugą kartę odblokowuje dopiero potwierdzenie MG. */
  unlocked = !editionLocked();

  async _renderHTML() {
    const locked = !this.unlocked;
    const card = (id, img, ver, name, desc) => {
      const open = EDITIONS_OPEN.includes(id) && (!locked || id === edition());
      return `<a class="pc-card ${this.pick === id ? "sel" : ""} ${open ? "" : "locked"}" data-action="pick" data-ed="${id}" ${open ? "" : `aria-disabled="true"`}>
        <span class="pc-radio"></span>${open ? "" : `<span class="pc-tag">${esc(EDITIONS_OPEN.includes(id) ? t("LOCKED") : t("SOON"))}</span>`}
        <img class="pc-art" src="${IMG(`${img}.webp`)}" data-fallback="${IMG(`${img}.svg`)}" alt="">
        <span class="pc-body"><span class="pc-ver">${esc(ver)}</span><span class="pc-name">${esc(name)}</span><span class="pc-desc">${esc(desc)}</span>
        </span></a>`;
    };
    const lockLine = locked
      ? `<p class="pc-lock"><i class="fa-solid fa-lock"></i> ${esc(t("This world plays edition {ed} — it is saved for good. Changing it recalculates every character.", { ed: edition() }))}
          <button type="button" data-action="unlock">${esc(t("Change the edition…"))}</button></p>`
      : "";
    return `<p class="pc-sub">${esc(t("The rules for this world (GM). You can change them later in the Fallout: Equestria settings."))}</p>${lockLine}
      <div class="pc-cards">
        ${card("1.22", "legacy", "LEGACY · v1.22", "Stable-Tec: A Brighter Future", t("The pre-war promise. The classic rules of the 1.22 rulebook — a complete base, frozen in time before the megaspells fell."))}
        ${card("1.23", "core", "CORE · v1.23", "Equestrian Wasteland: 200 Years After", t("Reality strikes. The 1.23 rules — the system's main rule set: temporary attribute changes become roll bonuses (×5, they don't stack), earth ponies get a roll bonus equal to their level, donkeys roll twice on CHA and INT, and more."))}
      </div>
      ${this.pick === "1.23" ? `<ul class="pc-changes">${CHANGES_123().map(c => `<li>${esc(c)}</li>`).join("")}</ul>` : ""}
      <a class="pc-banner ${this.wa ? "on" : ""}" data-action="almanac" role="switch" aria-checked="${this.wa}">
        <img class="pc-art" src="${IMG("almanac.webp")}" data-fallback="${IMG("almanac.svg")}" alt="">
        <span class="pc-body"><span class="pc-ver">${esc(t("ADD-ON · OUR RULES AND LOOKS"))}</span><span class="pc-name">Wanderer's Almanac</span>
          <span class="pc-desc">${esc(t("The Wanderer's notes: everything we added beyond the rulebook — the PipBuck casing and theme, sheet looks, animations, effects and sounds, and our rules: house rules, Project Horizons options, the hacking minigame, changelings. Off — pure 1.22 rulebook and its character sheet."))}</span></span>
        <span class="pc-toggle"></span></a>
      <footer class="pc-foot"><span>${esc(t("Tools (terminals, phone mode, the PipBuck screen) work either way."))}</span>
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
    if (!this.unlocked && el.dataset.ed !== edition()) return;
    this.pick = el.dataset.ed;
    this.render();
  }

  static #onAlmanac() { this.wa = !this.wa; this.render(); }

  /** Zmiana edycji zapisanej w świecie — tylko po świadomym potwierdzeniu MG. */
  static async #onUnlock() {
    if (!game.user.isGM) return;
    const other = edition() === "1.23" ? "1.22" : "1.23";
    const ok = await foundry.applications.api.DialogV2.confirm({
      window: { title: t("Change the rulebook edition?") },
      content: `<p>${esc(t("The world plays edition {from}. Switching to {to} changes how every character, NPC and creature is calculated: temporary attribute changes, derived values, earth ponies, donkeys and the catalog texts.", { from: edition(), to: other }))}</p>
        <p>${esc(t("Characters themselves aren't rewritten — switching back restores the old calculation. Make a backup of the world first anyway."))}</p>`,
      rejectClose: false
    });
    if (!ok) return;
    this.unlocked = true;
    this.pick = other;
    this.render();
  }

  static async #onSave() {
    if (!game.user.isGM) return;
    const from = edition();
    const changed = this.pick !== from || this.wa !== almanacOn() || this.wa !== rulesOn();
    await game.settings.set(F, "rulesEdition", this.pick);
    await lockEdition(this.pick, this.pick !== from ? from : null);
    await game.settings.set(F, "waLooks", this.wa);
    await game.settings.set(F, "waRules", this.wa);
    await game.settings.set(F, "protocolSet", true);
    await this.close();
    if (changed) {
      ui.notifications.info(t("Rules protocol saved. Reloading so everyone gets the new rules and looks."));
      game.socket?.emit?.(`system.${F}`, { kind: "protocol-reload" });
      setTimeout(() => foundry.utils.debouncedReload?.() ?? window.location.reload(), 600);
    }
  }
}

/** Co zmienia 1.23 w systemie (krótko, do okna protokołu). */
const CHANGES_123 = () => [
  t("Temporary attribute changes (chems, food, alcohol, clothing, armor, perks, illness) are roll bonuses: 1 point of 1.22 = +5 to the attribute's rolls and its skills. The attribute itself doesn't change."),
  t("Temporary bonuses don't stack: the strongest bonus and the strongest penalty to an attribute count."),
  t("Derived values: AGI — SATS ±5 per 5, movement ±5 ft per 10, sneaking ±5 ft per 20, flight ±5 ft per 5; END — wounds to maim ±1 per 5, to cripple ±1 per 10; STR — carry weight + the bonus; AGI penalties lower the initiative ¼ value."),
  t("Earth ponies: END and one chosen attribute get a roll bonus equal to the level (instead of +1 skill point per level)."),
  t("Donkeys: rolls based on CHA or INT are rolled twice — the better one counts."),
  t("Named armor: +3 to skill rolls instead of +5. Healing talismans hold 60 charges. With ≤ 1 working leg you drag along at 5 ft per two actions.")
];

export function openProtocol() {
  if (!game.user.isGM) return ui.notifications.warn(t("Only the GM sets the rules protocol."));
  const open = foundry.applications.instances?.get?.("foe-protocol");
  return open ? open.bringToFront?.() ?? open.render({ force: true }) : new FoeProtocol().render({ force: true });
}

/** Czy edycja jest już zapisana w świecie na stałe. */
export const editionLocked = () => !!game.settings.get(F, "rulesEditionLocked");

/**
 * Zapisuje edycję na stałe i dopisuje zmianę do dziennika świata (kto, kiedy, z jakiej na jaką).
 * from — poprzednia edycja (null przy pierwszym zapisie).
 */
export async function lockEdition(ed, from = null) {
  const log = (() => { try { return JSON.parse(game.settings.get(F, "rulesEditionLog") || "[]"); } catch { return []; } })();
  const first = !editionLocked();
  if (first || from) log.push({ at: new Date().toISOString(), by: game.user?.name ?? "", from, to: ed });
  await game.settings.set(F, "rulesEdition", ed);
  await game.settings.set(F, "rulesEditionLocked", true);
  if (first || from) await game.settings.set(F, "rulesEditionLog", JSON.stringify(log.slice(-50)));
}

/** Czy świat jest nowy: bez aktorów, scen i dzienników. */
export const isFreshWorld = ({ actors = 0, scenes = 0, journal = 0 } = {}) => !actors && !scenes && !journal;

export function registerProtocol() {
  game.settings.register(F, "rulesEdition", { scope: "world", config: false, type: String, default: "1.22" });
  // edycja na stałe: zapisana przy pierwszym uruchomieniu (istniejące światy — to, czym grały) albo przy zapisie protokołu
  game.settings.register(F, "rulesEditionLocked", { scope: "world", config: false, type: Boolean, default: false });
  game.settings.register(F, "rulesEditionLog", { scope: "world", config: false, type: String, default: "[]" });
  // Wanderer's Almanac: nasz wygląd i nasze zasady — osobno, domyślnie wyłączone (bez nich czysty podręcznik)
  const reload = () => foundry.utils.debouncedReload?.();
  game.settings.register(F, "waLooks", {
    name: "Wanderer's Almanac: our looks",
    hint: "Everything visual we added beyond the rulebook: the PipBuck casing and theme, the ladder of sheet looks (PipBuck screen, Stable, terminal, sheriff…), Ditzy Doo's survival-guide page for creatures, sheet effects, combat and status animations, sounds, 3D dice colours, the S.A.T.S. targeting screen, Tokenizer frames. Off — sheets look like the rulebook's character sheet.",
    scope: "world", config: true, type: Boolean, default: false, onChange: reload
  });
  game.settings.register(F, "waRules", {
    name: "Wanderer's Almanac: our rules",
    hint: "Our rules beyond the 1.22 rulebook: house rules (Geiger only with a PipBuck, overloading levels, one-roll telekinetic throws, extra power armor AGI penalty), Project Horizons options for the pink cloud and its levels 1, 2, 3 and 5, the hacking minigame, changelings, vehicles, Timberwolf statistics, the Shock weapon's Jolted mark. Off — the rulebook's rules.",
    scope: "world", config: true, type: Boolean, default: false, onChange: reload
  });
  game.settings.register(F, "protocolSet", { scope: "world", config: false, type: Boolean, default: false });
  class Menu extends ApplicationV2 { async render() { openProtocol(); return this; } }
  game.settings.registerMenu(F, "protocolMenu", {
    name: "Rules protocol",
    label: "Open",
    hint: "The rulebook edition (1.23 or Legacy 1.22) and the Wanderer's Almanac add-on — our rules and looks beyond the rulebook.",
    icon: "fa-solid fa-book-atlas",
    type: Menu,
    restricted: true
  });
  // bez Wanderer's Almanac: pojazdów nie ma w podręczniku 1.22 — nowych się nie tworzy (istniejące zostają)
  Hooks.on("preCreateActor", (doc, data, options) => {
    if (doc.type !== "vehicle" || rulesOn() || options?.foeAllowVehicle) return;
    ui.notifications.warn(t("Vehicles come with the Wanderer's Almanac add-on (the 1.22 rulebook has no vehicle rules). The GM turns it on in the rules protocol."));
    return false;
  });
  Hooks.once("ready", async () => {
    game.socket?.on?.(`system.${F}`, p => { if (p?.kind === "protocol-reload") window.location.reload(); });
    if (!game.user.isGM) return;
    const fresh = isFreshWorld({ actors: game.actors?.size, scenes: game.scenes?.size, journal: game.journal?.size });
    // nowy świat (bez aktorów, scen i dzienników): od razu 1.23 i okno protokołu do potwierdzenia (zapis blokuje edycję)
    if (!game.settings.get(F, "protocolSet") && fresh) {
      await game.settings.set(F, "rulesEdition", EDITION_NEW_WORLD);
      openProtocol();
      return;
    }
    // istniejący świat bez zapisanej edycji: zostaje na stałe przy tej, którą gra (domyślnie 1.22) — nic nie przełącza się samo
    if (!editionLocked()) await lockEdition(edition());
  });
}
