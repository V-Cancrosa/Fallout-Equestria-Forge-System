/**
 * Współpraca z modułami — każda część działa tylko z włączonym modułem, bez niego nic się nie dzieje:
 *   - Carousel Combat Tracker (combat-tracker-dock): wartości FoE przy portretach (SATS, karty szczęścia, rany, ruch),
 *     podpis pod imieniem (rasa · poziom, NPC, pojazd), kropki akcji w rundzie i kolorowe grupy akcji jednoczesnych,
 *   - Dice Tray (dice-calculator): tacka pod FoE — d100 na wierzchu, potem kości obrażeń z podręcznika,
 *   - Monk's Active Tile Triggers (monks-active-tiles): akcje kafelków „FoE: promieniowanie” i „FoE: pułapka” (obrażenia
 *     z kartą „Nanieś obrażenia”) — wbudowane „Hurt/Heal” odejmowałoby SATS (główny pasek tokena), a nie zadawało ran.
 * Wygląd PipBucka dla obu: styles/modules.css (z włączonym motywem interfejsu), wczytywany tu poza warstwami CSS.
 *   - Tokenizer (vtta-tokenizer) i Tokenizer 2 (tokenizer-2): ramki tokenów w stylu PipBucka (gracz — zielona,
 *     neutralny — bursztynowa, wróg — czerwona) jako domyślne ramki modułu (w Tokenizerze 2 — w przeglądarce ramek)
 *     i — opcjonalnie — sam token z ramką po zmianie portretu postaci.
 * Do tego lot: zmiana wysokości lotu (pegazy, pojazdy latające) przesuwa token w pionie o tę samą różnicę — moduł Levels
 * pokazuje wtedy lecącego kucyka na właściwej wysokości, a wymiana i terminale liczą odległość w pionie.
 */
import { foeSetting } from "./almanac.mjs";
import { t } from "./i18n.mjs";
import { tint } from "./dice3d.mjs";
import { radLevel } from "./body.mjs";
import { activeTokenizer, tkSetting, TK1, TK2 } from "./tokenizer.mjs";
import { decoratePortrait } from "./tracker.mjs";

const F = "foe-rpg";
const esc = s => foundry.utils.escapeHTML(String(s ?? ""));

// ======================================================================
// Carousel Combat Tracker
// ======================================================================

/** Wartości przy portretach (ścieżki względem actor.system; czego aktor nie ma, tego Carousel nie pokazuje). */
export function carouselAttributes() {
  return [
    { attr: "resources.sats.value", icon: "fa-solid fa-bolt", units: "SATS" },
    { attr: "resources.luck.value", icon: "fa-solid fa-clover", units: t("Luck") },
    { attr: "totalWounds", icon: "fa-solid fa-droplet", units: t("Wounds") },
    { attr: "speed", icon: "fa-solid fa-person-running", units: "ft" }
  ];
}

/** Podpis pod imieniem: „Pegaz · Poziom 3”, „Bawół · NPC”, „Pojazd”. */
export function carouselDescription(actor) {
  const s = actor?.system;
  if (!s) return null;
  if (actor.type === "character") return [s.race, `${t("Level")} ${s.level ?? 1}`].filter(Boolean).join(" · ");
  if (actor.type === "npc") return [s.race, "NPC"].filter(Boolean).join(" · ");
  if (actor.type === "creature") return [s.race, t("Creature")].filter(Boolean).join(" · ");
  if (actor.type === "vehicle") return t("Vehicle");
  return null;
}

function registerCarousel() {
  Hooks.once("combat-tracker-dock-init", config => {
    const defaults = config.defaultAttributesConfig;
    if (typeof defaults === "function") config.defaultAttributesConfig = () => ({ ...defaults(), [F]: carouselAttributes() });
    // podpis bierze się z klasy portretu (Carousel tworzy ją z CONFIG.combatTrackerDock.CombatantPortrait)
    const Base = config.CombatantPortrait;
    if (typeof Base !== "function") return;
    config.CombatantPortrait = class FoeCombatantPortrait extends Base {
      getDescription() {
        try { return carouselDescription(this.actor) ?? super.getDescription(); } catch { return super.getDescription(); }
      }
      // kropki akcji w rundzie i grupa akcji jednoczesnych (ta sama dziesiątka) przy portrecie
      async renderInner(...args) {
        const out = await super.renderInner(...args);
        try { decoratePortrait(this.element, this.combatant); } catch (err) { console.warn(`${F} | carousel portrait`, err); }
        return out;
      }
    };
  });
}

// ======================================================================
// Dice Tray
// ======================================================================

/** Kości na tacce: d100 (testy) na początku, potem kości obrażeń z podręcznika (najczęściej d12, d4, d20, d8, d10, d6). */
export const TRAY_DICE = ["d100", "d4", "d6", "d8", "d10", "d12", "d20"];

function registerDiceTray() {
  Hooks.once("dice-calculator.keymaps", (maps, Template) => {
    if (typeof Template !== "function") return;
    maps[F] = class FoeDiceMap extends Template {
      get rows() {
        const dice = this.dice;
        return [Object.fromEntries(TRAY_DICE.filter(k => dice[k]).map(k => [k, dice[k]]))];
      }
    };
  });
}

// ======================================================================
// Monk's Active Tile Triggers
// ======================================================================

/**
 * Promieniowanie z kafelka: rzut formuły pomniejszony o odporność (jak przy broni z promieniowaniem).
 * Zwraca { roll, rolled, rads, resist, total, level, levelUp } albo null (aktor bez licznika radów).
 */
export async function addRadiation(actor, formula) {
  const sys = actor?.system;
  if (!sys?.resources?.rads) return null;
  const roll = tint(await new Roll(String(formula || "0")).evaluate(), "trap");
  const rolled = Math.max(0, Math.round(Number(roll.total) || 0));
  const resist = Math.min(100, Math.max(0, Number(sys.radResistTotal) || 0));
  const rads = Math.round(rolled * (1 - resist / 100));
  const before = Number(sys.resources.rads.value) || 0;
  const total = before + rads;
  if (rads) await actor.update({ "system.resources.rads.value": total });
  const level = radLevel(total);
  return { roll, rolled, rads, resist, total, level, levelUp: !!level && level !== radLevel(before) };
}

/** Pułapka z kafelka: rzut obrażeń i karta z „Nanieś obrażenia” dla tokenów na kafelku (area — każda lokacja). */
export async function trapDamage({ formula, label, area = false, tokens = [] }) {
  const roll = tint(await new Roll(String(formula || "0")).evaluate(), "trap");
  const total = Math.max(0, Math.round(Number(roll.total) || 0));
  const name = String(label ?? "").trim() || t("Trap");
  const caught = tokens.map(x => x?.name).filter(Boolean).join(", ") || "—";
  return ChatMessage.create({
    speaker: { alias: name },
    rolls: [roll],
    content: `
    <div class="foe-card damage">
      <div class="fc-tag"><span>${t("PIPBUCK // TRAP")}</span><span>${esc(roll.formula)}</span></div>
      <h3>${esc(name)}</h3>
      <div class="fc-main"><div class="fc-roll">${total}<small>${t("DMG")}</small></div><div class="fc-outcome">${area ? t("Explosion") : t("Hit")}</div><div class="fc-sum">${esc(roll.formula)}</div></div>
      <div class="fc-meta"><div>${esc(area ? t("Explosion: each exposed location separately.") : t("One hit: pick the location in the damage window."))}</div><div>${esc(t("Caught: {names}", { names: caught }))}</div></div>
      <button type="button" class="foe-luck" data-action="foeApply"><i class="fa-solid fa-heart-crack"></i> ${t("Apply damage")}</button>
    </div>`,
    flags: { [F]: { damage: {
      specials: {}, shockWounds: 0, actorUuid: null, itemUuid: null, itemName: name, total, pre: total,
      critMult: 1, crit: false, aoe: !!area, loc: null, called: null, table: null, ignoreDT: 0, targets: tokens.map(x => x?.uuid).filter(Boolean)
    } } }
  });
}

/** Akcje FoE w formacie Monk's Active Tile Triggers (app — klasa MonksActiveTiles z jej zdarzenia). */
export function tileActions(app) {
  const who = { id: "entity", name: "MonksActiveTiles.ctrl.select-entity", type: "select", subtype: "entity",
    options: { show: ["token", "within", "players", "previous", "tagger"] },
    restrict: entity => entity instanceof (foundry.canvas?.placeables?.Token ?? Object) };
  const tokensOf = async args => ((await app.getEntities?.(args)) ?? []).filter(e => e?.actor);
  const summary = async (label, action, details) =>
    `<span class="action-style">${esc(label)}</span> <span class="entity-style">${await app.entityName?.(action.data?.entity || "token") ?? ""}</span>, <span class="details-style">"${esc(details)}"</span>`;
  return {
    radiation: {
      name: t("FoE: radiation"),
      ctrls: [
        who,
        { id: "formula", name: t("Rads (a number or dice, e.g. 2d10)"), type: "text", required: true },
        { id: "chat", name: "MonksActiveTiles.ctrl.chatmessage", type: "checkbox", defvalue: true }
      ],
      fn: async (args = {}) => {
        const tokens = await tokensOf(args);
        const lines = [], rolls = [];
        for (const tok of tokens) {
          const r = await addRadiation(tok.actor, args.action?.data?.formula);
          if (!r) continue;
          rolls.push(r.roll);
          lines.push(`<div><b>${esc(tok.name)}</b>: ${esc(t("+{n} rads", { n: r.rads }))}${r.resist ? ` ${esc(t("(rolled {r}, resistance {p}%)", { r: r.rolled, p: r.resist }))}` : ""} → ${r.total}${r.levelUp ? ` · <b>${esc(r.level.label)}</b>` : ""}</div>`);
        }
        if (args.action?.data?.chat !== false && lines.length) {
          await ChatMessage.create({
            speaker: { alias: t("Radiation") }, rolls,
            content: `<div class="foe-card reload"><div class="fc-tag"><span>${t("PIPBUCK // RADIATION")}</span><span>${esc(args.action?.data?.formula ?? "")}</span></div>
              <h3>${t("Geiger counter crackles")}</h3><div class="fc-calc">${lines.join("")}</div></div>`
          });
        }
        return { tokens, entities: tokens };
      },
      content: async (trigger, action) => summary(t("FoE: radiation"), action, action.data?.formula ?? "")
    },
    trap: {
      name: t("FoE: trap (damage)"),
      ctrls: [
        who,
        { id: "formula", name: t("Damage (dice, e.g. 3d12)"), type: "text", required: true },
        { id: "label", name: t("Trap name on the card"), type: "text" },
        { id: "area", name: t("Explosion — every exposed location"), type: "checkbox" }
      ],
      fn: async (args = {}) => {
        const tokens = await tokensOf(args);
        const d = args.action?.data ?? {};
        if (tokens.length) await trapDamage({ formula: d.formula, label: d.label, area: !!d.area, tokens });
        return { tokens, entities: tokens };
      },
      content: async (trigger, action) => summary(t("FoE: trap (damage)"), action, action.data?.formula ?? "")
    }
  };
}

function registerTileActions() {
  Hooks.on("setupTileActions", app => {
    try {
      app.registerTileGroup?.(F, "Fallout: Equestria");
      // registerTileAction przyjmuje tylko moduły (sprawdza game.modules.get) — system dopisuje swoje akcje wprost
      if (!app.triggerActions) return;
      for (const [name, action] of Object.entries(tileActions(app))) {
        const key = `${F}.${name}`;
        if (!app.triggerActions[key]) app.triggerActions[key] = { ...action, group: F };
      }
    } catch (err) { console.warn(`${F} | Monk's Active Tile Triggers`, err); }
  });
}

// ======================================================================
// Lot: wysokość lotu przesuwa token
// ======================================================================

const altitudeMovesToken = () => { try { return game.settings.get(F, "altitudeMovesToken") !== false; } catch { return true; } };

/** Różnica wysokości lotu z danych zmiany (null — wysokość się nie zmienia). */
export function altitudeDelta(actor, changes) {
  const next = foundry.utils.getProperty(changes ?? {}, "system.altitude") ?? changes?.["system.altitude"];
  if (next === undefined || next === null) return null;
  const delta = (Number(next) || 0) - (Number(actor?.system?.altitude) || 0);
  return delta || null;
}

function registerAltitudeSync() {
  game.settings.register(F, "altitudeMovesToken", {
    name: "Flight altitude moves the token",
    hint: "When a pegasus or a flying vehicle changes its flight altitude (sheet, flight, landing, fall), its token goes up or down by the same number of feet. With the Levels module it shows at the right height; handing over items and terminals count the vertical distance too.",
    scope: "world", config: true, type: Boolean, default: true
  });
  // różnica liczona przed zapisem (potem stara wysokość już przepada), przesunięcie — po zapisie, u tego, kto zmienił
  Hooks.on("preUpdateActor", (actor, changes, options, userId) => {
    if (userId !== game.user.id) return;
    const delta = altitudeDelta(actor, changes);
    if (delta) options.foeAltitude = delta;
  });
  Hooks.on("updateActor", (actor, changes, options, userId) => {
    const delta = Number(options?.foeAltitude) || 0;
    if (userId !== game.user.id || !delta || !altitudeMovesToken()) return;
    const tokens = actor.isToken ? [actor.token].filter(Boolean) : (actor.getActiveTokens?.(false, true) ?? []);
    for (const doc of tokens) {
      if (!doc?.isOwner) continue;
      doc.update({ elevation: (Number(doc.elevation) || 0) + delta }).catch(err => console.warn(`${F} | flight altitude → token`, err));
    }
  });
}


// ======================================================================
// Tokenizer (vtta-tokenizer) i Tokenizer 2 (tokenizer-2): ramki PipBucka i token z ramką po zmianie portretu
// ======================================================================

const FRAME_DIR = `systems/${F}/assets/frames`;
const FRAMES = { "default-frame-pc": "frame-pc.webp", "default-frame-npc": "frame-hostile.webp", "default-frame-neutral": "frame-neutral.webp" };
const tokenizerOn = () => !!activeTokenizer();
/** Aktorzy, którym MG właśnie robi token — zmiana portretu przez sam Tokenizer to nie nowy portret. */
const tokenizing = new Set();

/**
 * Ramka PipBucka jak domyślne ramki Tokenizera: postać gracza — zielona, wróg — czerwona, reszta — bursztynowa.
 * disposition: -1 wrogi, 0 neutralny, 1 przyjazny.
 */
export function frameFor(hasPlayerOwner, disposition) {
  if (hasPlayerOwner) return FRAMES["default-frame-pc"];
  return Number(disposition) === -1 ? FRAMES["default-frame-npc"] : FRAMES["default-frame-neutral"];
}
/** Portret bez obrazka (domyślna ikona Foundry albo systemu) — nie ma czego obrabiać. */
export const defaultPortrait = img => !img || /^icons\/svg\/|mystery-man|systems\/foe-rpg\/icons\//.test(String(img));
/** Ta sama grafika z innym dopiskiem „?…” (tak Tokenizer zapisuje portret po obróbce) — to nie nowy portret. */
export const samePortrait = (a, b) => String(a ?? "").split("?")[0] === String(b ?? "").split("?")[0];

function registerTokenizer() {
  game.settings.register(F, "tokenizerFrames", {
    name: "Tokenizer: PipBuck token frames",
    hint: "With the Tokenizer module: the PipBuck frames (player — green, neutral — amber, hostile — red) become its default frames. Frames you picked yourself in Tokenizer stay. With Tokenizer 2 they appear in its frame browser and framed tokens made after a new portrait use them.",
    scope: "world", config: true, type: Boolean, default: true,
    onChange: on => { if (on) setTokenizerFrames(); }
  });
  game.settings.register(F, "tokenizerAuto", {
    name: "Tokenizer: framed token after a new portrait",
    hint: "With the Tokenizer module: when a character gets a new portrait, the GM's Foundry makes its token with the default frame by itself (saved in Tokenizer's upload folder).",
    scope: "world", config: true, type: Boolean, default: true
  });
  Hooks.once("ready", () => { if (game.user.isGM && tokenizerOn()) setTokenizerFrames(); });
  // Tokenizer 2 nie ma ustawień „ramka domyślna”: ramki PipBucka idą do jego przeglądarki ramek
  Hooks.on(`${TK2}.registerFrames`, registry => {
    if (typeof registry?.registerLoader !== "function" || !foeSetting("tokenizerFrames")) return;
    registry.registerLoader({
      id: F,
      label: "Fallout: Equestria",
      load: async () => ({ subsections: [{ label: null, frames: [
        { src: `${FRAME_DIR}/${FRAMES["default-frame-pc"]}`, label: t("PipBuck — player") },
        { src: `${FRAME_DIR}/${FRAMES["default-frame-neutral"]}`, label: t("PipBuck — neutral") },
        { src: `${FRAME_DIR}/${FRAMES["default-frame-npc"]}`, label: t("PipBuck — hostile") }
      ] }] })
    });
  });
  // nowy portret: zaznaczone przed zapisem (wtedy znana jest stara grafika), token robi MG po zapisie
  Hooks.on("preUpdateActor", (actor, changes, options) => {
    if (!("img" in (changes ?? {})) || tokenizing.has(actor.id) || samePortrait(changes.img, actor.img) || defaultPortrait(changes.img)) return;
    options.foeTokenize = true;
  });
  Hooks.on("updateActor", (actor, changes, options, userId) => {
    if (!options?.foeTokenize) return;
    autoFrame(actor, userId);
  });
  Hooks.on("createActor", (actor, options, userId) => {
    if (defaultPortrait(actor.img) || !String(actor.prototypeToken?.texture?.src ?? "").match(/mystery-man|icons\/svg\/|^$/)) return;
    autoFrame(actor, userId);
  });
}

/** Ramki PipBucka jako domyślne w Tokenizerze — tylko tam, gdzie zostały ustawienia fabryczne modułu. */
async function setTokenizerFrames() {
  if (!game.user.isGM || activeTokenizer()?.id !== TK1 || !foeSetting("tokenizerFrames")) return;
  let n = 0;
  for (const [key, file] of Object.entries(FRAMES)) {
    const def = game.settings.settings.get(`${TK1}.${key}`);
    if (!def) continue;
    const cur = String(game.settings.get(TK1, key) ?? "");
    const ours = `[data] ${FRAME_DIR}/${file}`;
    if (cur === ours || cur !== def.default) continue;
    await game.settings.set(TK1, key, ours);
    n++;
  }
  if (n) ui.notifications.info(t("Tokenizer: PipBuck token frames set as the default frames."));
}

/**
 * Czy ten, kto zmienił portret, mógłby sam użyć Tokenizera — ta sama reguła co w module: MG, prawo wgrywania plików
 * albo brak zakazu dla graczy („disable-player”). Inaczej MG nie robi tokenu za niego (token powstaje z uprawnieniami MG).
 */
export function mayTokenize(user, playersBlocked) {
  if (!user) return false;
  return !!user.isGM || !!user.can?.("FILES_UPLOAD") || !playersBlocked;
}

async function autoFrame(actor, userId) {
  if (!game.users.activeGM?.isSelf || !foeSetting("tokenizerAuto")) return;
  const tk = activeTokenizer();
  if (!tk || tokenizing.has(actor.id)) return;
  // starszy Tokenizer i Tokenizer 2 mogą nie mieć tego ustawienia
  if (!mayTokenize(game.users.get(userId), !!tkSetting(tk.id, "disable-player"))) return;
  const api = tk.api;
  if (typeof (tk.v2 ? api?.tokenize : api?.autoToken) !== "function") return;
  tokenizing.add(actor.id);
  try {
    if (tk.v2) {
      // ramka PipBucka wybrana jak domyślne ramki starego Tokenizera; zapis od razu na aktorze
      const options = { useActorImg: true, wildcardMode: "keep", updateActor: true };
      if (foeSetting("tokenizerFrames")) {
        options.frameSrc = `${FRAME_DIR}/${frameFor(actor.hasPlayerOwner, actor.prototypeToken?.disposition)}`;
        options.forceBakedRing = true;
      }
      await api.tokenize(actor, options);
    } else {
      const tokenSrc = actor.token?.texture?.src ?? actor.prototypeToken?.texture?.src;
      if (samePortrait(tokenSrc, actor.img)) await api.autoToken(actor);
      else await api.autoToken(actor, { tokenFilename: actor.img });
    }
    ui.notifications.info(t("{name}: token with a frame made from the portrait (Tokenizer).", { name: actor.name }));
  } catch (err) {
    console.warn(`${F} | Tokenizer ${tk.v2 ? "tokenize" : "autoToken"}`, err);
  } finally {
    tokenizing.delete(actor.id);
  }
}

/**
 * Style dla modułów (styles/modules.css) zwykłym <link>: Foundry v13 wkłada style z system.json do warstwy „system”,
 * a style modułów do późniejszej „modules”, więc nadpisanie z system.json zawsze przegrywa. Plik spoza warstw wygrywa.
 */
function loadModuleStyles() {
  if (document.getElementById("foe-module-styles")) return;
  const link = document.createElement("link");
  link.id = "foe-module-styles";
  link.rel = "stylesheet";
  link.href = `systems/${F}/styles/modules.css?v=${encodeURIComponent(game.system?.version ?? "")}`;
  document.head.append(link);
}

export function registerIntegrations() {
  loadModuleStyles();
  registerCarousel();
  registerDiceTray();
  registerTileActions();
  registerAltitudeSync();
  registerTokenizer();
}
