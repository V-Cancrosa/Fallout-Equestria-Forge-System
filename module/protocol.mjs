/**
 * Okno „Protokół zasad” (MG): edycja podręcznika — dwie karty obok siebie (Legacy 1.22 / 1.23) — i baner dodatku
 * Wanderer's Almanac pod nimi. Pokazuje się raz w nowym świecie (wybrana 1.23); potem przycisk w Ustawieniach
 * Fallout: Equestria (Narzędzia MG). Istniejące światy zostają przy tym, co mają (bez zapisu — Legacy 1.22).
 * Grafiki: assets/protocol/{legacy,core,almanac}.webp (Vince), a do tego czasu zastępcze .svg.
 */
import { t } from "./i18n.mjs";
import { almanacOn, rulesOn } from "./almanac.mjs";
import { EDITIONS_OPEN, EDITION_NEW_WORLD, edition } from "./editions/world.mjs";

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
  looks = almanacOn();
  rules = rulesOn();
  initial = { edition: game.settings.get(F, "rulesEdition"), looks: this.looks, rules: this.rules, locked: editionLocked() };
  /** Edycja zapisana w świecie na stałe: drugą kartę odblokowuje dopiero potwierdzenie MG. */
  unlocked = !this.initial.locked;

  async _renderHTML() {
    const locked = !this.unlocked;
    const card = (id, img, ver, name, desc) => {
      const open = EDITIONS_OPEN.includes(id) && (!locked || id === edition());
      return `<button type="button" aria-pressed="${this.pick === id}" class="pc-card ${this.pick === id ? "sel" : ""} ${open ? "" : "locked"}" data-action="pick" data-ed="${id}" ${open ? "" : `disabled aria-disabled="true"`}>
        <span class="pc-radio"></span>${open ? "" : `<span class="pc-tag">${esc(EDITIONS_OPEN.includes(id) ? t("LOCKED") : t("SOON"))}</span>`}
        <img class="pc-art" src="${IMG(`${img}.webp`)}" data-fallback="${IMG(`${img}.svg`)}" alt="">
        <span class="pc-body"><span class="pc-ver">${esc(ver)}</span><span class="pc-name">${esc(name)}</span><span class="pc-desc">${esc(desc)}</span>
        </span></button>`;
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
      <section class="pc-banner ${this.looks || this.rules ? "on" : ""}">
        <img class="pc-art" src="${IMG("almanac.webp")}" data-fallback="${IMG("almanac.svg")}" alt="">
        <div class="pc-body"><span class="pc-ver">${esc(t("ADD-ON · OUR RULES AND LOOKS"))}</span><span class="pc-name">Wanderer's Almanac</span>
          <span class="pc-desc">${esc(t("Choose looks and house rules separately. Switching them off keeps the selected edition and your saved preferences."))}</span></div>
        <div class="pc-switches">
          <button type="button" data-action="almanac" data-part="looks" role="switch" aria-checked="${this.looks}">${esc(t("Sheet and interface appearance"))}<span class="pc-toggle"></span></button>
          <button type="button" data-action="almanac" data-part="rules" role="switch" aria-checked="${this.rules}">${esc(t("House rules"))}<span class="pc-toggle"></span></button>
        </div>
      </section>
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
    if (saving || !game.user.isGM || !EDITIONS_OPEN.includes(el.dataset.ed)) return;
    if (!this.unlocked && el.dataset.ed !== edition()) return;
    this.pick = el.dataset.ed;
    this.render();
  }

  static #onAlmanac(ev, el) {
    const part = el.dataset.part;
    if (!game.user.isGM || saving || !["looks", "rules"].includes(part)) return;
    this[part] = !this[part];
    el.setAttribute("aria-checked", String(this[part]));
    el.closest(".pc-banner").classList.toggle("on", this.looks || this.rules);
  }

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
    if (!game.user.isGM || saving || !EDITIONS_OPEN.includes(this.pick)) return;
    const from = edition();
    const initial = this.initial;
    if (!EDITIONS_OPEN.includes(initial.edition)) {
      ui.notifications.warn(t("Unknown saved edition. The system will use Legacy without changing the saved value."));
      return;
    }
    if (initial.edition !== game.settings.get(F, "rulesEdition") || initial.locked !== editionLocked()
      || initial.looks !== almanacOn() || initial.rules !== rulesOn()) {
      ui.notifications.warn(t("Another change was saved. Reopen the rules protocol before saving."));
      return this.close();
    }
    if (this.pick !== from && !this.unlocked) return;
    const changed = this.pick !== from || this.looks !== initial.looks || this.rules !== initial.rules;
    saving = true;
    try {
      if (!await lockEdition(this.pick, this.pick !== from ? from : null)) return;
      if (this.looks !== initial.looks) await game.settings.set(F, "waLooks", this.looks);
      if (this.rules !== initial.rules) await game.settings.set(F, "waRules", this.rules);
      if (!game.settings.get(F, "protocolSet")) await game.settings.set(F, "protocolSet", true);
      await this.close();
    } finally { saving = false; }
    if (changed) {
      ui.notifications.info(t("Rules protocol saved. Reloading so everyone gets the new rules and looks."));
      game.socket?.emit?.(`system.${F}`, { kind: "protocol-reload" });
      setTimeout(() => window.location.reload(), 600);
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
export async function lockEdition(ed, from = null, { automatic = false } = {}) {
  const canWrite = () => automatic ? activeGm() : game.user?.isGM;
  if (!canWrite() || !EDITIONS_OPEN.includes(ed)) return false;
  const current = game.settings.get(F, "rulesEdition");
  const first = !editionLocked();
  // Nie nadpisuj nieznanego zapisu ani wyboru innego MG.
  if (!EDITIONS_OPEN.includes(current) || (current !== ed && from !== current)) return false;
  if (!first && current === ed) return true;
  let log;
  try { log = JSON.parse(game.settings.get(F, "rulesEditionLog") || "[]"); } catch { log = null; }
  if (!Array.isArray(log)) {
    ui.notifications.warn(t("Cannot read the edition history. The rules protocol was not saved."));
    return false;
  }
  log.push({ at: new Date().toISOString(), by: game.user?.name ?? "", from: current === ed ? null : current, to: ed });
  if (current !== ed) await game.settings.set(F, "rulesEdition", ed);
  if (!canWrite()) return false;
  if (first) await game.settings.set(F, "rulesEditionLocked", true);
  if (!canWrite()) return false;
  await game.settings.set(F, "rulesEditionLog", JSON.stringify(log.slice(-50)));
  return true;
}

/** Scena nie jest konieczna, żeby świat zawierał już zapisane dane. */
const collections = ["actors", "scenes", "journal", "items", "tables", "playlists", "folders", "macros", "cards", "combats", "messages"];
export const isFreshWorld = (counts = {}) => collections.every(k => !counts[k]);

const activeGm = () => game.user?.isGM && game.users?.activeGM?.isSelf === true;

// Starsze światy mogą mieć tylko ustawienia systemu, bez jawnie wybranej edycji.
function hasSavedSettings() {
  const storage = game.settings.storage?.get("world");
  if (Array.isArray(storage?.contents)) return storage.contents.some(s => s.key?.startsWith(F + "."));
  if (typeof storage?.getSetting !== "function") return null;
  return ["rulesEdition", "waLooks", "waRules", "specialsMigrated", "shockMigrated", "listIconsMigrated",
    "armorFireMigrated", "naturalWeaponsMigrated"].some(key => storage.getSetting(F + "." + key));
}

let saving = false;

export function registerProtocol() {
  game.settings.register(F, "rulesEdition", { scope: "world", config: false, type: String, default: "1.22" });
  // edycja na stałe: zapisana przy pierwszym uruchomieniu (istniejące światy — to, czym grały) albo przy zapisie protokołu
  game.settings.register(F, "rulesEditionLocked", { scope: "world", config: false, type: Boolean, default: false });
  game.settings.register(F, "rulesEditionLog", { scope: "world", config: false, type: String, default: "[]" });
  // Wanderer's Almanac: nasz wygląd i nasze zasady — osobno, domyślnie wyłączone (bez nich czysty podręcznik)
  const reload = () => { if (!saving) foundry.utils.debouncedReload?.(); };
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
    if (!activeGm()) return;
    const current = game.settings.get(F, "rulesEdition");
    if (!EDITIONS_OPEN.includes(current)) {
      ui.notifications.warn(t("Unknown saved edition. The system will use Legacy without changing the saved value."));
      return;
    }
    if (editionLocked()) return;
    const fresh = isFreshWorld(Object.fromEntries(collections.map(k => [k, game[k]?.size])));
    let saved;
    try { saved = hasSavedSettings(); } catch { saved = null; }
    if (saved === null) {
      ui.notifications.warn(t("World settings are unavailable. Automatic rules setup has been skipped."));
      return;
    }
    const log = game.settings.get(F, "rulesEditionLog");
    if (!game.settings.get(F, "protocolSet") && fresh && (!log || log === "[]") && (!saved || current === EDITION_NEW_WORLD)) {
      if (current !== EDITION_NEW_WORLD) await game.settings.set(F, "rulesEdition", EDITION_NEW_WORLD);
      if (activeGm()) openProtocol();
      return;
    }
    // Dotychczasowy profil zostaje. Nie odtwarzaj brakującego dziennika na podstawie zawartości aktorów.
    await lockEdition(current, null, { automatic: true });
  });
}
