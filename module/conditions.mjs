import { tint } from "./dice3d.mjs";
import { attrRollMod, attrRollNotes } from "./edition.mjs";
import { clearFlag } from "./flags.mjs";
import { rollTest, locationName } from "./rolls.mjs";
import { hitTableFor, tableLocations, effectiveDT, woundsFrom, isMetalArmor } from "./combat.mjs";
import { spendActions } from "./tracker.mjs";
import { t, tn, tfields } from "./i18n.mjs";

/**
 * Stany z efektów specjalnych broni (s. 200–202), zapisane we flagach aktora `foe-rpg.conditions`:
 *   burning   { rounds }            — ogień: 3d12 na każdą lokację na koniec rundy
 *   shocked   { dice }              — elektryczność: raz na koniec rundy 3d12 (maszyny 6d12)
 *   poisoned  { type }              — trucizna radskorpiona: 1 rana na rundę w głowę lub tułów do utraty przytomności
 *   paralyzed { ok, bad, locked }   — trucizna mantykory: paraliż, rzuty END ½ (3 sukcesy z rzędu znoszą)
 *   jolted    { rounds }            — broń Shock (zasada domowa): sam znak „Porażony prądem” do końca następnej rundy
 * Ikony tokenów: stany FoE z tokens.mjs (te same identyfikatory co w Foundry: burning, shock, poison, paralysis).
 */
export const CONDITIONS = tfields({
  burning: { label: "Burning", status: "burning" },
  shocked: { label: "Shocked", status: "shock" },
  poisoned: { label: "Poisoned (radscorpion)", status: "poison" },
  paralyzed: { label: "Paralyzed (manticore)", status: "paralysis" },
  jolted: { label: "Jolted (Shock weapon)", status: "shock" }
}, ["label"]);

const esc = s => foundry.utils.escapeHTML(String(s ?? ""));

export async function toggleStatus(actor, id, active) {
  if (!CONFIG.statusEffects?.some(s => s.id === id)) return;
  if (!!actor.statuses?.has(id) === active) return;
  await actor.toggleStatusEffect?.(id, { active, overlay: id === "dead" });
}

/**
 * Wola MG: postać jednak żyje. Rany głowy i tułowia, które zabijały, spadają do jednej poniżej progu (ciężko ranna,
 * ale żywa), znika stan „martwy” i oznaczenie pokonanego w walce. Pozostałe rany i stany zostają.
 */
export async function spareFromDeath(actor) {
  if (!game.user.isGM) return null;
  const upd = {};
  for (const k of ["head", "torso"]) {
    const L = actor.system.locations?.[k];
    if (L?.lethal) upd[`system.locations.${k}.wounds`] = Math.max(0, (Number(L.limit) || 1) - 1);
  }
  if (Object.keys(upd).length) await actor.update(upd);
  await toggleStatus(actor, "dead", false);
  for (const c of game.combats?.contents ?? []) {
    for (const cb of c.combatants.filter(x => x.actor === actor || x.actorId === actor.id)) if (cb.defeated) await cb.update({ defeated: false });
  }
  return ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor }),
    whisper: ChatMessage.getWhisperRecipients("GM").map(u => u.id),
    content: `<p>${t("GM's decision: {name} survives. Head and torso wounds drop to one below the lethal limit; the KIA status is removed.", { name: esc(actor.name) })}</p>`
  });
}

/** Stany, które może nałożyć „Nanieś obrażenia” — do cofnięcia. */
const UNDO_STATUSES = ["dead", "unconscious", "prone", "burning", "shock", "poison", "paralysis"];

/** Migawka celu tuż przed naniesieniem obrażeń: rany lokacji, zużycie pancerza, rady, stany i znaki. */
export function damageSnapshot(actor) {
  const sys = actor.system ?? {};
  return {
    actor: actor.uuid,
    wounds: Object.fromEntries(Object.entries(sys.locations ?? {}).map(([k, L]) => [k, Number(L?.wounds) || 0])),
    wear: [...(actor.items ?? [])].filter(i => i.type === "armor").map(i => ({ _id: i.id, wear: foundry.utils.deepClone(i.system?.wear ?? {}) })),
    rads: Number(sys.resources?.rads?.value) || 0,
    statuses: UNDO_STATUSES.filter(id => actor.statuses?.has?.(id)),
    conditions: foundry.utils.deepClone(actor.getFlag?.("foe-rpg", "conditions") ?? {})
  };
}

/** Przywróć migawkę: postać wraca do stanu sprzed obrażeń (także martwa → żywa). */
export async function restoreSnapshot(actor, snap) {
  const upd = { "system.resources.rads.value": snap.rads };
  for (const [k, n] of Object.entries(snap.wounds ?? {})) upd[`system.locations.${k}.wounds`] = n;
  await actor.update(upd);
  const wear = (snap.wear ?? []).filter(w => actor.items.get(w._id)).map(w => ({ _id: w._id, "system.wear": w.wear }));
  if (wear.length) await actor.updateEmbeddedDocuments("Item", wear);
  for (const key of Object.keys(CONDITIONS)) {
    const old = snap.conditions?.[key];
    if (old) await actor.setFlag("foe-rpg", `conditions.${key}`, old);
    else if (actor.getFlag("foe-rpg", `conditions.${key}`)) await clearFlag(actor, `conditions.${key}`);
  }
  for (const id of UNDO_STATUSES) await toggleStatus(actor, id, snap.statuses?.includes(id) ?? false);
  if (!snap.statuses?.includes("dead")) {
    for (const c of game.combats?.contents ?? []) {
      for (const cb of c.combatants.filter(x => x.actor === actor || x.actorId === actor.id)) if (cb.defeated) await cb.update({ defeated: false });
    }
  }
}

/**
 * MG: cofnij obrażenia z karty ran w całości (wszystkie cele albo tylko jeden — actorUuid). Karta dostaje znacznik
 * „cofnięte”, więc drugie kliknięcie nic nie robi.
 */
export async function undoDamage(message, actorUuid = null) {
  if (!game.user.isGM) return null;
  const w = message?.getFlag?.("foe-rpg", "wounds");
  const done = new Set(w?.undone ?? []);
  const snaps = (w?.undo ?? []).filter(s => !done.has(s.actor) && (!actorUuid || s.actor === actorUuid));
  if (!snaps.length) return ui.notifications.warn(t("Nothing to undo on this card."));
  const names = [];
  for (const snap of snaps) {
    const doc = await fromUuid(snap.actor).catch(() => null);
    const actor = doc?.actor ?? doc;
    if (!actor) continue;
    await restoreSnapshot(actor, snap);
    names.push(actor.name);
    done.add(snap.actor);
  }
  await message.setFlag("foe-rpg", "wounds.undone", [...done]);
  return ChatMessage.create({
    speaker: message.speaker,
    whisper: ChatMessage.getWhisperRecipients("GM").map(u => u.id),
    content: `<p>${t("GM: damage undone for {list} — wounds, armor, rads and states are back as they were before the hit.", { list: names.map(esc).join(", ") })}</p>`
  });
}

/** Ostatnia karta ran tej postaci, której MG jeszcze nie cofnął. */
export function lastDamageFor(actor) {
  const msgs = game.messages?.contents ?? [];
  for (let i = msgs.length - 1; i >= 0; i--) {
    const w = msgs[i].getFlag?.("foe-rpg", "wounds");
    const snap = w?.undo?.find(s => s.actor === actor.uuid);
    if (snap) return (w.undone ?? []).includes(snap.actor) ? null : { message: msgs[i], uuid: snap.actor };
  }
  return null;
}

export const conditionsOf = actor => Object.fromEntries(Object.entries(actor?.getFlag?.("foe-rpg", "conditions") ?? {}).filter(([, v]) => v));

export async function setCondition(actor, key, data) {
  await actor.setFlag("foe-rpg", `conditions.${key}`, data);
  await toggleStatus(actor, CONDITIONS[key].status, true);
}

export async function clearCondition(actor, key) {
  await clearFlag(actor, `conditions.${key}`);
  // ikona zostaje, dopóki trzyma ją inny stan (prąd z Electricity i znak broni Shock mają tę samą)
  const status = CONDITIONS[key].status;
  if (Object.keys(conditionsOf(actor)).some(k => k !== key && CONDITIONS[k]?.status === status)) return;
  await toggleStatus(actor, status, false);
}

/** Broń Shock: znak do końca następnej rundy (licznik końców rund: ta i następna). */
export const JOLT_ROUNDS = 2;

/** DT przy obrażeniach z ognia (bez pancerza) albo prądu (tylko pancerz niemetalowy). */
function ongoingDT(actor, loc, mode) {
  const L = actor.system.locations[loc];
  if (mode === "fire") return L.naturalDt + (L.fireDt ?? 0);   // Cyberpony, Zebra Augmented: +10 DT od ognia
  let best = 0;
  for (const i of actor.items) {
    if (i.type !== "armor" || !i.system.equipped || !i.system.cover?.[loc] || isMetalArmor(i.system)) continue;
    best = Math.max(best, (i.system.dt || 0) - (i.system.wear?.[loc] || 0));
  }
  return L.naturalDt + best;
}

/** Obrażenia na każdą lokację celu (jeden rzut). Zwraca linie do karty czatu. */
async function damageAllLocations(actor, formula, mode) {
  const r = tint(await new Roll(formula).evaluate(), "damage");
  const sys = actor.system;
  const table = hitTableFor(sys.race);
  const update = {};
  const lines = [];
  for (const k of tableLocations(table)) {
    const dt = ongoingDT(actor, k, mode);
    const after = Math.max(0, r.total - effectiveDT(dt));
    const w = woundsFrom(after, sys.dmgPerWound);
    if (w) update[`system.locations.${k}.wounds`] = sys.locations[k].wounds + w;
    lines.push(`${locationName(k, table)}: ${r.total} − DT ${dt} → ${w}`);
  }
  if (Object.keys(update).length) await actor.update(update);
  return { roll: r, lines };
}

async function afterWounds(actor, notes) {
  if (actor.system.dead) { await toggleStatus(actor, "dead", true); notes.push(t("DEAD")); }
  else if (actor.system.unconsciousRisk) notes.push(t("losing consciousness: END ¾ roll on every action"));
}

/** Efekty końca rundy dla jednego aktora. Zwraca true, jeśli coś się stało. */
export async function endOfRound(actor) {
  const c = conditionsOf(actor);
  // znak broni Shock mija po cichu — bez karty na czacie
  if (c.jolted) {
    const left = (c.jolted.rounds ?? 1) - 1;
    if (left > 0) await actor.setFlag("foe-rpg", "conditions.jolted.rounds", left);
    else await clearCondition(actor, "jolted");
    delete c.jolted;
  }
  if (!Object.keys(c).length) return false;
  const blocks = [];
  const rolls = [];

  if (c.burning) {
    const { roll, lines } = await damageAllLocations(actor, "3d12", "fire");
    rolls.push(roll);
    const left = (c.burning.rounds ?? 1) - 1;
    if (left > 0) await actor.setFlag("foe-rpg", "conditions.burning.rounds", left);
    else await clearCondition(actor, "burning");
    blocks.push({ title: t("Fire: 3d12 = {n}", { n: roll.total }), lines, note: left > 0 ? tn(left, "burns for {n} more round", "burns for {n} more rounds") : t("the fire went out") });
  }
  if (c.shocked) {
    const { roll, lines } = await damageAllLocations(actor, c.shocked.dice || "3d12", "electric");
    rolls.push(roll);
    await clearCondition(actor, "shocked");
    blocks.push({ title: t("Electricity: {dice} = {n}", { dice: c.shocked.dice || "3d12", n: roll.total }), lines, note: t("PipBuck and power armor shut down (2 actions to restart)") });
  }
  if (c.poisoned) {
    const sys = actor.system;
    if (sys.unconsciousRisk) {
      await toggleStatus(actor, "unconscious", true);
      blocks.push({ title: t("Radscorpion poison"), lines: [], note: t("unconscious — without an antidote, after an hour an END ¾ roll for their life") });
    } else {
      const loc = sys.locations.head.wounds <= sys.locations.torso.wounds ? "head" : "torso";
      await actor.update({ [`system.locations.${loc}.wounds`]: sys.locations[loc].wounds + 1 });
      blocks.push({ title: t("Radscorpion poison"), lines: [t("{loc}: +1 wound", { loc: locationName(loc) })], note: t("an antidote or antivenom stops it") });
    }
  }
  if (c.paralyzed) {
    blocks.push({ title: t("Paralysis (manticore)"), lines: [], note: c.paralyzed.locked ? t("paralyzed for 1d4 hours (an antidote helps)") : t("END ½ roll on every action — 3 successes in a row end the paralysis") });
  }

  const notes = [];
  await afterWounds(actor, notes);
  await ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor }),
    rolls,
    content: `
    <div class="foe-card wounds">
      <div class="fc-tag"><span>${t("PIPBUCK // END OF ROUND")}</span><span>${esc(actor.name)}</span></div>
      ${blocks.map(b => `<div class="dmg-res"><h4>${esc(b.title)}</h4>${b.lines.map(l => `<div>${esc(l)}</div>`).join("")}<div class="fc-meta">${esc(b.note)}</div></div>`).join("")}
      ${notes.length ? `<div class="fc-meta"><b class="warn">${esc(notes.join(" · "))}</b></div>` : ""}
    </div>`
  });
  return true;
}

/** Rzut testowy bez okna (np. END przeciw truciźnie); zwraca wynik karty: success / crit-success / fail / crit-fail. */
export async function quickTest(actor, label, baseTn, step, attr = "") {
  // 1.23: premie do rzutu (tymczasowe, kucyk ziemski za poziom) nie są częścią progu (edition.mjs)
  const mod = attr ? attrRollMod(actor, attr) : 0;
  const msg = await rollTest(actor, { label, baseTn, step, mod, notes: attr ? attrRollNotes(actor, attr) : [], ...(attr ? { attr } : {}) });
  return msg?.getFlag?.("foe-rpg", "test")?.result ?? msg?.flags?.["foe-rpg"]?.test?.result ?? "fail";
}
const passed = r => r === "success" || r === "crit-success";

/**
 * Ranny ponad 4×END (pasek „TRACI PRZYTOMNOŚĆ”): przed każdą akcją rzut END ¾. Porażka — utrata przytomności, akcji nie ma.
 * Wołane z okna rzutu (promptMfd) i z akcji bez rzutu (przeładowanie, gaszenie się, przemiana). Zwraca true, gdy można działać.
 */
export async function stayConscious(actor) {
  const sys = actor?.system;
  if (!sys || sys.dead || !sys.unconsciousRisk) return true;
  let on = true;
  try { on = game.settings.get("foe-rpg", "consciousnessRolls") !== false; } catch { /* brak ustawienia */ }
  if (!on) return true;
  if (actor.statuses?.has("unconscious")) {
    ui.notifications.warn(t("{name} is unconscious.", { name: actor.name }));
    return false;
  }
  const res = await quickTest(actor, t("Staying conscious (END ¾, wounds {n}/{max})", { n: sys.totalWounds, max: sys.unconsciousAt }), sys.attributes.end.tn, "3/4", "end");
  if (passed(res)) return true;
  await toggleStatus(actor, "unconscious", true);
  ui.notifications.warn(t("{name} passes out — the action doesn't happen.", { name: actor.name }));
  return false;
}

export function registerConditionSettings() {
  game.settings.register("foe-rpg", "consciousnessRolls", {
    name: "Losing consciousness: END ¾ roll before every action",
    hint: "With wounds totalling 4×END or more, every action (a roll from the sheet, an attack, a spell, reloading…) first rolls END MFD ¾; a failure knocks the character out and the action doesn't happen.",
    scope: "world", config: true, type: Boolean, default: true
  });
}

/** Gaszenie się: AGI MFD ½ (dwie akcje), sukces gasi ogień. */
export async function extinguish(actor) {
  if (!(await stayConscious(actor))) return;
  await spendActions(actor, 2, t("putting out fire"));
  const res = await quickTest(actor, t("Putting out fire (AGI, 2 actions)"), actor.system.attributes.agi.tn, "1/2", "agi");
  if (passed(res)) { await clearCondition(actor, "burning"); ui.notifications.info(t("{name}: fire put out.", { name: actor.name })); }
}

/** Rzut przeciw paraliżowi mantykory: 3 sukcesy z rzędu znoszą, 3 porażki z rzędu = 1d4 godziny (krytyki liczą się podwójnie). */
export async function resistParalysis(actor) {
  const c = conditionsOf(actor).paralyzed;
  if (!c) return;
  const res = await quickTest(actor, t("Resisting paralysis (END)"), actor.system.attributes.end.tn, "1/2", "end");
  const step = res.startsWith("crit") ? 2 : 1;
  const next = passed(res) ? { ok: (c.ok ?? 0) + step, bad: 0 } : { ok: 0, bad: (c.bad ?? 0) + step };
  if (next.ok >= 3) {
    await clearCondition(actor, "paralyzed");
    return ui.notifications.info(t("{name}: the paralysis wears off next round.", { name: actor.name }));
  }
  await actor.setFlag("foe-rpg", "conditions.paralyzed", { ...next, locked: next.bad >= 3 });
}

/** Pierwszy rzut przeciw truciźnie po trafieniu. */
export async function poisonCheck(actor, type) {
  if (type === "radscorpion") {
    const res = await quickTest(actor, t("Resisting radscorpion poison (END)"), actor.system.attributes.end.tn, "3/4", "end");
    if (!passed(res)) await setCondition(actor, "poisoned", { type });
    return passed(res) ? t("resisted the poison") : t("poisoned: 1 wound per round");
  }
  if (type === "manticore") {
    const res = await quickTest(actor, t("Resisting manticore venom (END)"), actor.system.attributes.end.tn, "1/2", "end");
    if (!passed(res)) await setCondition(actor, "paralyzed", { ok: 0, bad: 1, locked: false });
    return passed(res) ? t("resisted the venom") : t("paralyzed");
  }
  return t("poison — effect per the weapon's description (GM)");
}

/** Lista stanów do karty postaci. */
export function conditionRows(actor) {
  const c = conditionsOf(actor);
  return Object.entries(c).filter(([k]) => CONDITIONS[k]).map(([k, v]) => ({
    key: k,
    label: CONDITIONS[k].label,
    detail: k === "burning" ? t("3d12 to every location at the end of the round, {n} left", { n: v.rounds ?? 1 })
      : k === "shocked" ? t("{dice} to every location at the end of the round", { dice: v.dice || "3d12" })
      : k === "poisoned" ? t("1 wound per round to the head or torso until unconscious")
      : k === "jolted" ? t("marker only, no extra damage; wears off at the end of the next round")
      : v.locked ? t("paralyzed for 1d4 hours") : t("END ½ roll on every action (successes in a row: {ok}/3, failures: {bad}/3)", { ok: v.ok ?? 0, bad: v.bad ?? 0 }),
    extinguish: k === "burning",
    resist: k === "paralyzed" && !v.locked
  }));
}
