/**
 * Przeciąganie na pasek makr: broń (atak), zaklęcia, manewry lotu, przedmioty do użycia (chemia, leki, jedzenie,
 * woda, mikstury), umiejętności i atrybuty. Upuszczenie na pasek tworzy makro, które robi to samo, co kliknięcie na karcie.
 * Makro odwołuje się do postaci i przedmiotu po uuid — działa też z zamkniętą kartą; skasowany przedmiot — ostrzeżenie.
 */
import { ATTRS, SKILLS } from "./data.mjs";
import { t } from "./i18n.mjs";

const F = "foe-rpg";
const KIND = "FoeAction";
/** Akcje karty, które można przeciągnąć (data-action → rodzaj). */
const DRAGGABLE = {
  rollWeapon: "item", castSpell: "item", performManeuver: "item", useProduct: "item",
  rollSkill: "skill", rollAttr: "attr"
};
const ITEM_ICONS = { weapon: "icons/svg/sword.svg", spell: "icons/svg/daze.svg", gear: "icons/svg/item-bag.svg" };

/** Pasek makr: ikony przeciągania na wierszach karty (wywoływane w _onRender kart postaci i stworów). */
export function enableHotbarDrag(root, actor) {
  if (!root || !actor?.isOwner) return;
  const sel = Object.keys(DRAGGABLE).map(a => `[data-action="${a}"]`).join(", ");
  for (const el of root.querySelectorAll(sel)) {
    if (el.dataset.foeDrag) continue;
    el.dataset.foeDrag = "1";
    el.setAttribute("draggable", "true");
    el.addEventListener("dragstart", ev => {
      const kind = DRAGGABLE[el.dataset.action];
      const data = { type: KIND, kind, actor: actor.uuid };
      if (kind === "item") {
        const id = el.closest("[data-item-id]")?.dataset.itemId ?? actor.items.find(i => i.type === "weapon")?.id;
        if (!id) return;
        data.item = id;
      } else data.key = el.dataset.key;
      ev.dataTransfer.setData("text/plain", JSON.stringify(data));
      ev.stopPropagation();
    });
  }
}

/** Nazwa i ikona makra dla przeciągniętej akcji. */
export function macroFor(data, actor) {
  if (data.kind === "item") {
    const item = actor.items.get(data.item);
    if (!item) return null;
    return { name: `${actor.name}: ${item.name}`, img: item.img || ITEM_ICONS[item.type] || "icons/svg/dice-target.svg" };
  }
  if (data.kind === "skill" && SKILLS[data.key]) return { name: `${actor.name}: ${SKILLS[data.key].label}`, img: actor.img || "icons/svg/d20-black.svg" };
  if (data.kind === "attr" && ATTRS[data.key]) return { name: `${actor.name}: ${ATTRS[data.key]}`, img: actor.img || "icons/svg/d20-black.svg" };
  return null;
}

/** Wykonanie akcji z makra (game.foe.runAction). */
export async function runAction({ kind, actor: actorUuid, item: itemId, key } = {}) {
  const actor = await fromUuid(actorUuid).catch(() => null);
  if (!actor) return ui.notifications.warn(t("The character for this macro no longer exists."));
  if (!actor.isOwner) return ui.notifications.warn(t("You don't own: {name}.", { name: actor.name }));
  if (kind === "item") {
    const item = actor.items.get(itemId);
    if (!item) return ui.notifications.warn(t("{name} no longer has this item — drag it to the hotbar again.", { name: actor.name }));
    return useItemAction(actor, item);
  }
  const { promptMfd, rollTest } = await import("./rolls.mjs");
  const { rollContext } = await import("./effects.mjs");
  if (kind === "skill") {
    const s = actor.system.skills?.[key];
    if (!s) return null;
    if (key === "lockpick") {
      const { rollLockpick } = await import("./doors.mjs");
      if (await rollLockpick(actor)) return null;
    }
    const rc = rollContext(actor, { kind: "skill", skill: key, skillAttr: s.attr }, { manualMod: s.mod });
    const r = await promptMfd(SKILLS[key].label, s.tn, rc);
    return r ? rollTest(actor, { label: SKILLS[key].label, baseTn: s.tn, ...r }) : null;
  }
  if (kind === "attr") {
    const a = actor.system.attributes?.[key];
    if (!a) return null;
    const rc = rollContext(actor, { kind: "attr", attr: key });
    const r = await promptMfd(`${ATTRS[key]} (×10)`, a.tn, rc);
    return r ? rollTest(actor, { label: ATTRS[key], baseTn: a.tn, ...r }) : null;
  }
  return null;
}

/** To samo, co kliknięcie przedmiotu na karcie. */
async function useItemAction(actor, item) {
  if (item.type === "weapon") return (await import("./attack.mjs")).attackWithWeapon(actor, item);
  if (item.type === "spell") {
    if (item.system.tradition === "flight") return (await import("./flight.mjs")).performManeuver(actor, item);
    if (item.system.tradition === "zebra") return item.sheet?.render(true);
    return (await import("./magic.mjs")).castSpell(actor, item);
  }
  if (item.type === "gear") {
    const { waterCapacity } = await import("./water-data.mjs");
    if (waterCapacity(item)) return (await import("./water.mjs")).openWaterDialog(actor, item);
    const cat = item.system.category;
    if (cat === "drug") return (await import("./chems.mjs")).useChem(actor, item);
    if (cat === "medical") return (await import("./healing.mjs")).useHealItem(actor, item);
    if (cat === "food") return (await import("./survival.mjs")).eatItem(actor, item);
    if (["potion", "talisman"].includes(cat)) return (await import("./zebra.mjs")).useProduct(actor, item);
  }
  return item.sheet?.render(true);
}

/** Hak hotbarDrop: nasze akcje → makro skryptu (istniejące makro o tej samej treści jest używane ponownie). */
export function registerHotbar() {
  Hooks.on("hotbarDrop", (bar, data, slot) => {
    if (data?.type !== KIND) return true;
    makeMacro(data, slot);
    return false;
  });
}

async function makeMacro(data, slot) {
  const actor = await fromUuid(data.actor).catch(() => null);
  const meta = actor && macroFor(data, actor);
  if (!meta) return;
  const args = { kind: data.kind, actor: data.actor, ...(data.item ? { item: data.item } : {}), ...(data.key ? { key: data.key } : {}) };
  const command = `game.foe.runAction(${JSON.stringify(args)});`;
  let macro = game.macros.find(m => m.command === command && m.isOwner);
  macro ??= await Macro.create({ name: meta.name, type: "script", img: meta.img, command, flags: { [F]: { action: args } } });
  if (macro) await game.user.assignHotbarMacro(macro, slot);
}
