/**
 * Inicjatywa i tracker walki (podręcznik s. 436–437).
 *   - d100 ± próg AGI ¼ (gracz wybiera po rzucie: odjąć = szybciej, dodać = później) − premie z cech; niższy działa pierwszy,
 *   - 2 akcje na turę (licznik w trackerze, atak i przeładowanie odhaczają same),
 *   - runda zaskoczenia: zaskoczeni nie działają, atakujący mają 1 akcję, potem wszyscy rzucają od nowa,
 *   - opcjonalnie: ten sam rząd dziesiątek = akcje jednoczesne.
 */

const { DialogV2 } = foundry.applications.api;
import { clearFlag } from "./flags.mjs";
import { t } from "./i18n.mjs";
import { tensGroups, groupOf } from "./movement-data.mjs";
import { actorEffects } from "./effects.mjs";

const esc = s => foundry.utils.escapeHTML(String(s ?? ""));
const signed = n => (n > 0 ? `+${n}` : `${n}`).replace("-", "−");
const F = "foe-rpg";

/** Ile akcji ma walczący w tej rundzie. */
export function maxActions(combat, combatant) {
  if (combat?.getFlag(F, "surprise")) return combatant.getFlag(F, "surprised") ? 0 : 1;
  return 2;
}
const usedActions = c => Number(c.getFlag(F, "used")) || 0;
const tensOn = () => { try { return !!game.settings.get(F, "simultaneousTens"); } catch { return false; } };
const autoNext = () => { try { return game.settings.get(F, "autoNextTurn") !== false; } catch { return true; } };

/** Grupy jednoczesnych akcji w walce (pusta mapa, gdy opcja „ta sama dziesiątka” jest wyłączona). */
export function combatGroups(combat) {
  if (!combat || !tensOn()) return new Map();
  return tensGroups(combat.combatants.contents.map(c => ({ initiative: Number.isNumeric(c.initiative) ? Number(c.initiative) : NaN })));
}

/** Czy walczący działa teraz: jego tura albo (akcje jednoczesne) ta sama dziesiątka co bieżący. */
export function actsNow(combat, c, groups = combatGroups(combat)) {
  const cur = combat?.combatant;
  if (!cur || !c) return false;
  if (cur.id === c.id) return true;
  const a = groupOf(groups, Number(cur.initiative));
  return !!a && a === groupOf(groups, Number(c.initiative));
}

/** Kolory grup jednoczesnych (kolejne grupy w kolejności inicjatywy). */
export const GROUP_COLORS = ["#4dd2ff", "#ff9f43", "#c77dff", "#ff6b9a", "#7bed9f"];

const SOCKET = `system.${F}`;

/**
 * Skąd się biorą liczby na karcie inicjatywy: stałe premie z cech po nazwie (już wliczone),
 * sytuacyjne („gdy …”) jako przypomnienie, i obniżona wartość AGI ¼ przy tymczasowej karze AGI.
 */
function initSources(actor) {
  const sys = actor?.system;
  if (!sys) return {};
  let fx = [];
  try { fx = actorEffects(actor); } catch { fx = []; }
  const ini = fx.filter(e => e.type === "initiative" && (Number(e.value) || 0));
  const out = {
    fxList: ini.filter(e => !e.when).map(e => ({ label: String(e.source ?? ""), v: -(Number(e.value) || 0) })),
    sitList: ini.filter(e => e.when).map(e => ({ label: String(e.source ?? ""), v: -(Number(e.value) || 0), when: String(e.when) }))
  };
  const q0 = Math.max(0, Math.floor((Number(sys.attributes?.agi?.tn) || 0) / 4));
  if (q0 !== (Number(sys.initAgi) || 0)) out.q0 = q0;
  return out;
}

/**
 * Karta inicjatywy na czacie (s. 436): najpierw d100, potem właściciel postaci (albo MG) wybiera na karcie,
 * ile z progu AGI ¼ odjąć albo dodać. Do wyboru tracker pokazuje wariant najszybszy (−¼).
 * data: { combat, combatant, name, d100, q, fx, mod } — mod null = jeszcze nie wybrano.
 */
export function initCardHtml(data) {
  const { name, d100, q, fx } = data;
  const chosen = data.mod !== null && data.mod !== undefined;
  const mod = chosen ? data.mod : -q;
  const total = d100 + mod - fx;
  const sum = `d100 ${d100}${q || chosen ? ` ${mod < 0 ? "−" : "+"} ${Math.abs(mod)} (AGI ¼)` : ""}${fx ? ` ${signed(-fx)} (${t("traits")})` : ""}`;
  // przed wyborem: 1) zasady zwinięte na górze, 2) kość jako baza, 3) zmienne po nazwie, 4) warianty z już wliczonymi cechami.
  // po wyborze: zostaje wynik końcowy, reszta zwinięta w „Szczegóły”.
  const fxList = Array.isArray(data.fxList) ? data.fxList : [];
  const sitList = Array.isArray(data.sitList) ? data.sitList : [];
  const vars = [
    ...(Number.isFinite(data.q0) ? [`<li class="pen"><span>${t("Temporary AGI penalty: AGI ¼ {a} → {b}", { a: data.q0, b: q })}</span></li>`] : []),
    ...fxList.map(f => `<li><span>${esc(f.label)}</span><b>${signed(f.v)}</b></li>`),
    ...(fx && !fxList.length ? [`<li><span>${t("traits")}</span><b>${signed(-fx)}</b></li>`] : []),
    ...sitList.map(f => `<li class="sit"><span>${esc(f.label)} <small>(${esc(t(f.when))})</small></span><b>${signed(f.v)}?</b></li>`)
  ];
  const varsHtml = vars.length ? `
    <div class="fc-init-vars">
      <span class="h">${t("Perks and traits (included in the options):")}</span>
      <ul>${vars.join("")}</ul>
      ${sitList.length ? `<div class="fc-meta">${t("Marked “?” — situational, not included: ask the GM if it applies now.")}</div>` : ""}
    </div>` : "";
  const rules = `${t("Lower initiative acts earlier.")} ${t("Formula (p. 436): 1d100 ± AGI ¼, then trait and perk modifiers (Quick Witted…); each point of a temporary AGI penalty lowers the ¼ value by 5.")}`;
  const fold = (label, body) => `
    <div class="fc-more fc-info">
      <button type="button" class="fc-expand" data-action="foeExpand" aria-expanded="false"><span class="o">▸ ${label}</span><span class="c">▾ ${label}</span></button>
      <div class="fc-more-body">${body}</div>
    </div>`;
  const base = d100 - fx;   // kość z już wliczonymi cechami — środek linii wyboru (±0 AGI)
  if (!chosen && q) {
    return `
    <div class="foe-card test foe-init">
      <div class="fc-tag"><span>${t("PIPBUCK // INITIATIVE")}</span><span>d100</span></div>
      <h3>${esc(name)}</h3>
      ${fold(t("How initiative works"), `<div class="fc-meta">${rules} ${t("Choose before announcing: subtract up to AGI ¼ ({q}) to act sooner, add to wait (p. 436). Until then the tracker shows the fastest option.", { q })}</div>`)}
      <div class="fc-init-base"><span>${t("Base — d100 roll")}</span><b>${d100}</b></div>
      ${varsHtml}
      <div class="fc-init-pick">
        <button type="button" data-init="sub" title="${t("Subtract → {n}", { n: base - q })}"><span class="l">−${q} AGI</span><b>${base - q}</b><small>${t("sooner")}</small></button>
        <button type="button" data-init="zero" class="mid"><span class="l">±0 AGI</span><b>${base}</b><small>${t("as rolled")}</small></button>
        <button type="button" data-init="add" title="${t("Add → {n}", { n: base + q })}"><span class="l">+${q} AGI</span><b>${base + q}</b><small>${t("later")}</small></button>
        <span class="fc-init-own"><span class="l">${t("Custom value (from −{q} to +{q})", { q })}</span>
          <input type="number" name="init-own" value="0" min="${-q}" max="${q}" step="1">
          <button type="button" data-init="own"><i class="fa-solid fa-pen"></i> ${t("Custom")}</button></span>
      </div>
    </div>`;
  }
  return `
    <div class="foe-card test foe-init">
      <div class="fc-tag"><span>${t("PIPBUCK // INITIATIVE")}</span><span>d100</span></div>
      <h3>${esc(name)}</h3>
      <div class="fc-main">
        <div class="fc-roll">${total}<small>${t("INIT.")}</small></div>
        <div class="fc-outcome">${mod < 0 ? t("Faster") : mod > 0 ? t("Waits") : t("Initiative")}</div>
        <div class="fc-sum">${sum}</div>
      </div>
      ${fold(t("Details"), `${varsHtml}<div class="fc-meta">${rules}</div>`)}
    </div>`;
}

/** Zapis wyboru: inicjatywa walczącego i karta (gdy nie wolno edytować cudzej wiadomości — przez MG). */
async function applyInitChoice(message, mod) {
  const data = message.flags?.[F]?.init;
  if (!data) return;
  const q = Number(data.q) || 0;
  mod = Math.max(-q, Math.min(q, Math.round(Number(mod) || 0)));
  const combat = game.combats?.get(data.combat);
  const c = combat?.combatants.get(data.combatant);
  if (c) await c.update({ initiative: data.d100 + mod - (Number(data.fx) || 0) });
  const next = { ...data, mod };
  await message.update({ content: initCardHtml(next), [`flags.${F}.init`]: next });
}

function decorateInit(message, html) {
  const data = message.flags?.[F]?.init;
  const root = html instanceof HTMLElement ? html : html?.[0];
  if (!data || !root) return;
  const box = root.querySelector(".fc-init-pick");
  if (!box) return;
  const c = game.combats?.get(data.combat)?.combatants.get(data.combatant);
  const may = game.user.isGM || !!c?.isOwner;
  if (data.mod !== null && data.mod !== undefined) { box.remove(); return; }
  // cudza postać: widać rzut i oba warianty, ale bez przycisków wyboru
  if (!may) {
    box.querySelectorAll("button").forEach(x => { x.disabled = true; });
    box.querySelector(".fc-init-own")?.remove();
    return;
  }
  box.addEventListener("click", async ev => {
    const b = ev.target.closest("button[data-init]");
    if (!b) return;
    ev.preventDefault();
    const q = Number(data.q) || 0;
    const mod = b.dataset.init === "sub" ? -q : b.dataset.init === "add" ? q : b.dataset.init === "zero" ? 0 : Number(box.querySelector("input[name=init-own]")?.value);
    box.querySelectorAll("button").forEach(x => { x.disabled = true; });
    if (message.isOwner) await applyInitChoice(message, mod);
    else if (game.users.activeGM) game.socket.emit(SOCKET, { kind: "init-pick", msg: message.id, mod, user: game.user.id });
    else ui.notifications.warn(t("The GM must be online to save this choice."));
  });
}

/** W FoE RPG niższa inicjatywa działa pierwsza. */
/**
 * Przycisk „Inicjatywa” na karcie: dodaje token postaci do walki na tej scenie i rzuca (z wyborem ± AGI).
 * Gdy walki jeszcze nie ma, MG ją tworzy tym samym kliknięciem; gracz dostaje podpowiedź.
 */
export async function rollActorInitiative(actor) {
  const tokens = actor.getActiveTokens?.() ?? [];
  if (!tokens.length) return ui.notifications.warn(t("{name}: place this character's token on the scene to join the combat.", { name: actor.name }));
  if (!game.combat && !game.user.isGM) return ui.notifications.warn(t("There's no combat yet — the GM starts it in the combat tab (swords) or by clicking “Initiative” here."));
  const c = game.combat?.getCombatantsByActor?.(actor)?.[0];
  if (c && Number.isNumeric(c.initiative)) {
    const again = await foundry.applications.api.DialogV2.confirm({
      window: { title: t("Initiative") }, content: `<p>${t("{name} already has initiative {n}. Roll again?", { name: foundry.utils.escapeHTML(actor.name), n: `<b>${c.initiative}</b>` })}</p>`
    });
    if (!again) return null;
  }
  return actor.rollInitiative({ createCombatants: true, rerollInitiative: true });
}

export class FoeCombat extends Combat {
  _sortCombatants(a, b) {
    const ia = Number.isNumeric(a.initiative) ? a.initiative : Infinity;
    const ib = Number.isNumeric(b.initiative) ? b.initiative : Infinity;
    return (ia - ib) || (b.actor?.system.attributes?.agi.total ?? 0) - (a.actor?.system.attributes?.agi.total ?? 0)
      || (a.id > b.id ? 1 : -1);
  }

  /**
   * „Rzuć wszystkim” / „Rzuć za NPC” z trackera (i z Carousel): własna lista walczących bez inicjatywy.
   * Sprawdzamy „brak liczby”, a nie tylko null — inicjatywa po resecie bywa też undefined.
   */
  async rollAll(options = {}) {
    const ids = this.combatants.filter(c => c.isOwner && !Number.isNumeric(c.initiative)).map(c => c.id);
    return this.rollInitiative(ids, options);
  }

  async rollNPC(options = {}) {
    const ids = this.combatants.filter(c => c.isOwner && !Number.isNumeric(c.initiative)
      && (c.isNPC ?? !c.actor?.hasPlayerOwner)).map(c => c.id);
    return this.rollInitiative(ids, options);
  }

  /**
   * Rzut inicjatywy: d100, potem gracz wybiera ± AGI ¼ (MG za swoich NPC i przy „rzuć wszystkim” — odejmowanie).
   * Błąd przy jednym walczącym nie zatrzymuje reszty (wcześniej jeden wyjątek przerywał całe „Rzuć wszystkim”).
   */
  async rollInitiative(ids, { updateTurn = true, messageOptions = {}, messageMode = null } = {}) {
    ids = typeof ids === "string" ? [ids] : Array.from(ids ?? []);
    const currentId = this.combatant?.id;
    const ask = ids.length === 1 || !game.user.isGM;
    // tryb wiadomości (v13: messageOptions.rollMode, v14: messageMode) — nie jako pole wiadomości
    const { rollMode, messageMode: msgMode, ...extra } = messageOptions ?? {};
    const mode = messageMode ?? msgMode ?? rollMode ?? null;
    const updates = [];
    for (const id of ids) {
      const c = this.combatants.get(id);
      if (!c?.isOwner) continue;
      try {
        const sys = c.actor?.system;
        const q = Number(sys?.initAgi) || 0;
        const fx = Number(sys?.initFx) || 0;
        const roll = await new Roll("1d100").evaluate();
        const player = !!c.actor?.hasPlayerOwner;
        // wybór na karcie czatu: gracz zawsze; MG — przy rzucie jednej postaci. „Rzuć wszystkim” u MG — od razu −¼.
        const pick = !!q && ask && (player || !game.user.isGM);
        const data = { combat: this.id, combatant: id, name: c.name, d100: roll.total, q, fx, mod: pick ? null : -q, ...initSources(c.actor) };
        updates.push({ _id: id, initiative: roll.total - q - fx });
        const msg = {
          speaker: ChatMessage.getSpeaker({ actor: c.actor, token: c.token, alias: c.name }),
          rolls: [roll],
          sound: CONFIG.sounds.dice,
          flavor: "",
          content: initCardHtml(data),
          flags: { [F]: { init: data } },
          ...extra
        };
        if (mode && typeof ChatMessage.applyMode === "function") ChatMessage.applyMode(msg, mode);
        else if (mode && typeof ChatMessage.applyRollMode === "function") ChatMessage.applyRollMode(msg, mode);
        await ChatMessage.create(msg);
      } catch (err) {
        console.error(`${F} | initiative ${c.name}`, err);
        ui.notifications.error(t("{name}: initiative roll failed — see the console (F12).", { name: c.name }));
      }
    }
    if (!updates.length) return this;
    await this.updateEmbeddedDocuments("Combatant", updates);
    if (updateTurn && currentId) {
      const turn = this.turns.findIndex(tr => tr.id === currentId);
      if (turn >= 0) await this.update({ turn });
    }
    return this;
  }
}

/** Odhacza akcje postaci w bieżącej walce (atak, przeładowanie, gaszenie). */
export async function spendActions(actor, n = 1, what = t("action")) {
  const combat = game.combat;
  if (!combat?.started || !actor) return;
  const c = combat.getCombatantsByActor?.(actor)?.[0] ?? combat.combatants.find(x => x.actor === actor);
  if (!c?.isOwner) return;
  const max = maxActions(combat, c);
  const used = usedActions(c);
  if (used + n > max) ui.notifications.warn(t("{name}: {what} — {left} of {max} actions left this round.", { name: c.name, what, left: Math.max(0, max - used), max }));
  await c.setFlag(F, "used", Math.min(max, used + n));
}

/** Okno rundy zaskoczenia: kto jest zaskoczony. */
async function startSurprise(combat) {
  const rows = combat.combatants.contents.map(c =>
    `<label class="atk-row atk-check"><input type="checkbox" name="s-${c.id}"><span>${esc(c.name)}</span><small>${t("tick if surprised")}</small></label>`).join("");
  const picked = await DialogV2.wait({
    window: { title: t("Surprise round") },
    classes: ["foe-rpg", "foe-roll-dialog"],
    position: { width: 420 },
    content: `<div class="foe-dialog">${rows}
      <p class="hint">${t("The surprised don't act and don't roll initiative. Attackers have 1 action each. When the round ends, everyone rolls initiative again.")}</p></div>`,
    rejectClose: false,
    buttons: [{ action: "ok", label: t("btn|Start"), icon: "fa-solid fa-eye-slash", default: true,
      callback: (ev, btn) => combat.combatants.contents.filter(c => btn.form.elements[`s-${c.id}`]?.checked).map(c => c.id) }]
  });
  if (!picked) return;
  await combat.updateEmbeddedDocuments("Combatant", combat.combatants.contents.map(c => ({
    _id: c.id, [`flags.${F}.surprised`]: picked.includes(c.id), [`flags.${F}.used`]: 0, [`flags.${F}.moved`]: 0, [`flags.${F}.moveSpent`]: 0,
    ...(picked.includes(c.id) ? { initiative: null } : {})
  })));
  await combat.setFlag(F, "surprise", true);
  if (!combat.started) await combat.startCombat();
  ChatMessage.create({ content: `<div class="foe-card test"><div class="fc-tag"><span>${t("PIPBUCK // SURPRISE")}</span><span>${t("round {n}", { n: 1 })}</span></div>
    <div class="fc-meta">${t("Surprised: {list}. Attackers have 1 action each.", { list: picked.map(id => esc(combat.combatants.get(id)?.name)).join(", ") || t("nobody") })}</div></div>` });
}

export function registerTrackerHooks() {
  Hooks.on("renderChatMessageHTML", (message, html) => {
    try { decorateInit(message, html); } catch (err) { console.warn(`${F} | initiative card`, err); }
  });
  Hooks.once("ready", () => {
    game.socket.on(SOCKET, async p => {
      if (p?.kind !== "init-pick" || !game.users.activeGM?.isSelf) return;
      const msg = game.messages.get(p.msg);
      const data = msg?.flags?.[F]?.init;
      const c = data && game.combats?.get(data.combat)?.combatants.get(data.combatant);
      const user = game.users.get(p.user);
      if (!msg || !c || !user || !c.testUserPermission(user, "OWNER") || (data.mod !== null && data.mod !== undefined)) return;
      await applyInitChoice(msg, p.mod);
    });
  });
  // Nowa runda: odnowione akcje; koniec rundy zaskoczenia → wszyscy rzucają inicjatywę od nowa
  Hooks.on("updateCombat", async (combat, changed, options) => {
    if (!("round" in changed) || !game.users.activeGM?.isSelf) return;
    const forward = options?.direction ? options.direction > 0 : changed.round > (combat.previous?.round ?? changed.round);
    if (!forward) return;
    const endSurprise = combat.getFlag(F, "surprise") && changed.round > 1;
    await combat.updateEmbeddedDocuments("Combatant", combat.combatants.contents.map(c => ({
      _id: c.id, [`flags.${F}.used`]: 0, [`flags.${F}.moved`]: 0, [`flags.${F}.moveSpent`]: 0,
      ...(endSurprise ? { [`flags.${F}.surprised`]: false } : {})
    })));
    if (endSurprise) {
      await clearFlag(combat, "surprise");
      await combat.resetAll();
      ChatMessage.create({ content: `<div class="foe-card test"><div class="fc-tag"><span>${t("PIPBUCK // SURPRISE OVER")}</span><span>${t("round {n}", { n: changed.round })}</span></div>
        <div class="fc-meta">${t("Everyone rolls initiative again (the dice icon next to the name in the tracker).")}</div></div>` });
    }
    if (!endSurprise && combat.combatant) queueAutoNext(combat, combat.combatant.id);
  });

  // Koniec akcji → następna tura (u aktywnego MG). Też: tura zaskoczonego (0 akcji) przechodzi od razu.
  Hooks.on("updateCombatant", (c, changed) => {
    if (!foundry.utils.hasProperty(changed, `flags.${F}.used`)) return;
    queueAutoNext(c.combat, c.id);
  });
  Hooks.on("updateCombat", (combat, changed) => {
    if (!("turn" in changed || "round" in changed)) return;
    refreshDockGroups(combat);
    // nowa runda — dopiero po wyzerowaniu liczników (niżej, w obsłudze rundy)
    const c = combat.combatant;
    if (c && !("round" in changed)) queueAutoNext(combat, c.id);
  });

  Hooks.on("renderCombatTracker", (app, html) => {
    const root = html instanceof HTMLElement ? html : html?.[0];
    const combat = app.viewed ?? game.combat;
    if (!root || !combat) return;
    const groups = combatGroups(combat);
    for (const li of root.querySelectorAll("[data-combatant-id]")) {
      const c = combat.combatants.get(li.dataset.combatantId);
      if (!c || li.querySelector(".foe-ct")) continue;
      const max = maxActions(combat, c);
      const used = usedActions(c);
      const box = document.createElement("div");
      box.className = "foe-ct";
      let html = "";
      if (combat.getFlag(F, "surprise") && c.getFlag(F, "surprised")) html += `<span class="foe-ct-tag surprised">${t("SURPRISED")}</span>`;
      else if (combat.started) {
        html += `<span class="foe-ct-pips" title="${t("Actions this round (click to tick off)")}">${Array.from({ length: max }, (_, i) =>
          `<a class="foe-pip ${i < used ? "used" : ""}" data-i="${i}"></a>`).join("")}</span>`;
      }
      const moved = Number(c.getFlag(F, "moved")) || 0;
      if (combat.started && moved > 0) html += `<span class="foe-ct-tag move" title="${t("Moved this round")}"><i class="fa-solid fa-shoe-prints"></i> ${Math.round(moved)} ft</span>`;
      const grp = Number.isNumeric(c.initiative) ? groupOf(groups, Number(c.initiative)) : null;
      if (grp) {
        const color = GROUP_COLORS[grp.index % GROUP_COLORS.length];
        li.classList.add("foe-sim");
        li.style.setProperty("--foe-sim", color);
        if (combat.started && actsNow(combat, c, groups)) li.classList.add("foe-sim-now");
        html += `<span class="foe-ct-tag sim" title="${t("Same tens — simultaneous actions")}">⇄ ${grp.from}–${grp.to} · ${grp.size}</span>`;
      }
      if (!html) continue;
      box.innerHTML = html;
      box.addEventListener("click", async ev => {
        const pip = ev.target.closest(".foe-pip");
        if (!pip) return;
        ev.preventDefault();
        ev.stopPropagation();
        if (!c.isOwner) return;
        const i = Number(pip.dataset.i);
        await c.setFlag(F, "used", i < usedActions(c) ? i : i + 1);
      });
      (li.querySelector(".token-name") ?? li).append(box);
    }

    if (game.user.isGM && !root.querySelector(".foe-surprise")) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "foe-surprise";
      btn.title = t("Surprise round (p. 436)");
      btn.innerHTML = `<i class="fa-solid fa-eye-slash"></i> ${t("Surprise")}`;
      btn.addEventListener("click", () => startSurprise(combat));
      const bar = root.querySelector(".combat-tracker-header") ?? root.querySelector("header") ?? root;
      bar.append(btn);
    }
  });
}

const pendingNext = new Map();
/**
 * Automatyczne przejście tury: bieżący walczący nie ma już akcji (wydał obie albo jest zaskoczony).
 * Tylko u aktywnego MG, z krótką zwłoką (żeby było widać ostatnią kropkę) i ponownym sprawdzeniem.
 */
function queueAutoNext(combat, combatantId) {
  if (!combat?.started || !autoNext() || !game.users.activeGM?.isSelf) return;
  if (pendingNext.has(combat.id)) return;
  const check = () => {
    const c = combat.combatant;
    return c && c.id === combatantId && !c.isDefeated && usedActions(c) >= maxActions(combat, c);
  };
  if (!check()) return;
  const round = combat.round, turn = combat.turn;
  pendingNext.set(combat.id, setTimeout(async () => {
    pendingNext.delete(combat.id);
    if (!game.combats.has(combat.id) || combat.round !== round || combat.turn !== turn || !check()) return;
    try { await combat.nextTurn(); } catch (err) { console.warn(`${F} | auto next turn`, err); }
  }, 900));
}

/**
 * Carousel Combat Tracker: wyróżnienie grupy, która działa teraz (zmiana tury nie przerysowuje portretów).
 * Same oznaczenia grup i kropki akcji dopisuje portret (integrations.mjs → decoratePortrait).
 */
export function refreshDockGroups(combat = game.combat) {
  const dock = document.querySelector("#combat-dock");
  if (!dock || !combat) return;
  const groups = combatGroups(combat);
  for (const el of dock.querySelectorAll(".combatant-portrait[data-combatant-id]")) {
    const c = combat.combatants.get(el.dataset.combatantId);
    el.classList.toggle("foe-sim-now", !!c && combat.started && !!groupOf(groups, Number(c.initiative)) && actsNow(combat, c, groups));
  }
}

/** Oznaczenia FoE na portrecie Carousel: akcje w rundzie, przebyte stopy, grupa jednoczesnych akcji. */
export function decoratePortrait(el, combatant) {
  const combat = combatant?.combat;
  if (!el || !combat) return;
  el.querySelector(".foe-dock")?.remove();
  el.classList.remove("foe-sim", "foe-sim-now");
  const groups = combatGroups(combat);
  const grp = Number.isNumeric(combatant.initiative) ? groupOf(groups, Number(combatant.initiative)) : null;
  const box = document.createElement("div");
  box.className = "foe-dock";
  let html = "";
  if (combat.started) {
    const max = maxActions(combat, combatant), used = usedActions(combatant);
    html += `<span class="foe-dock-pips">${Array.from({ length: max }, (_, i) => `<i class="${i < used ? "used" : ""}"></i>`).join("")}</span>`;
  }
  if (grp) {
    el.classList.add("foe-sim");
    el.style.setProperty("--foe-sim", GROUP_COLORS[grp.index % GROUP_COLORS.length]);
    if (combat.started && actsNow(combat, combatant, groups)) el.classList.add("foe-sim-now");
    html += `<span class="foe-dock-sim" data-tooltip="${t("Same tens — simultaneous actions")}">⇄ ${grp.from}</span>`;
  }
  if (!html) return;
  box.innerHTML = html;
  el.append(box);
}

export function registerTrackerSettings() {
  game.settings.register(F, "autoNextTurn", {
    name: "Next turn when actions run out",
    hint: "When the acting combatant (PC or NPC) has used all actions of the round, the combat tracker moves to the next one by itself. A surprised combatant's turn (0 actions) is skipped too.",
    scope: "world",
    config: true,
    type: Boolean,
    default: true
  });
  game.settings.register(F, "simultaneousTens", {
    name: "Simultaneous actions (same tens)",
    hint: "Optional rule (p. 444): combatants with initiative in the same tens (e.g. 40–49) act simultaneously — the tracker and the Carousel mark each group with its own color and highlight the whole group while it acts; moving any of them costs actions.",
    scope: "world",
    config: true,
    type: Boolean,
    default: false,
    onChange: () => { ui.combat?.render(); ui.combatDock?.updateCombatants?.(); }
  });
}
