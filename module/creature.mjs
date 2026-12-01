/**
 * Stwór ↔ NPC (tylko MG): zmiana typu aktora z zachowaniem wszystkich danych (te same pola — creature-data.mjs).
 * NPC zostaje Stworem tylko wtedy, gdy jest stworem z bestiariusza albo ghulem; Stwór staje się NPC w rzadkich
 * przypadkach (np. dziki ghul odzyskuje rozum).
 */
import { t } from "./i18n.mjs";
import { loadBestiary } from "./bestiary.mjs";
import { canBecomeCreature } from "./creature-data.mjs";

const F = "foe-rpg";

/** Rodzaj z bestiariusza: z flagi albo (starsze NPC) z nazwy wpisu. */
export async function bestiaryKind(actor) {
  const own = actor?.getFlag?.(F, "bestiaryKind");
  if (own) return own;
  const name = actor?.getFlag?.(F, "bestiary");
  if (!name) return "";
  try { return (await loadBestiary()).find(e => e.name === name)?.kind ?? ""; } catch { return ""; }
}

/** Wpis bestiariusza dla aktora (strona, poziom zagrożenia, ruch, łup) albo null. */
export async function bestiaryEntry(actor) {
  const name = actor?.getFlag?.(F, "bestiary");
  if (!name) return null;
  try { return (await loadBestiary()).find(e => e.name === name) ?? null; } catch { return null; }
}

/** Zamień NPC na Stwora albo Stwora na NPC (MG, z potwierdzeniem). */
export async function convertActorType(actor) {
  if (!game.user.isGM || !["npc", "creature"].includes(actor?.type)) return;
  const to = actor.type === "creature" ? "npc" : "creature";
  if (to === "creature" && !canBecomeCreature({ kind: await bestiaryKind(actor), race: actor.system?.race })) {
    return ui.notifications.warn(t("{name} cannot become a creature: only creatures from the bestiary and ghouls can. Playable races stay NPCs.", { name: actor.name }));
  }
  const ok = await foundry.applications.api.DialogV2.confirm({
    window: { title: to === "creature" ? t("Turn into a creature") : t("Turn into an NPC") },
    content: `<p>${to === "creature"
      ? t("{name} becomes a creature: a compact page from the survival guide instead of the full sheet. All statistics, items and wounds stay.", { name: foundry.utils.escapeHTML(actor.name) })
      : t("{name} becomes an NPC with the full character sheet. All statistics, items and wounds stay.", { name: foundry.utils.escapeHTML(actor.name) })}</p>`
  });
  if (!ok) return;
  await actor.sheet?.close();
  await actor.update({ type: to, "==system": actor.system.toObject() });
  if (to === "creature" && !actor.getFlag(F, "bestiaryKind")) {
    const kind = await bestiaryKind(actor);
    if (kind) await actor.setFlag(F, "bestiaryKind", kind);
  }
  try { actor._sheet = null; } catch { /* nowa karta przy następnym otwarciu */ }
  actor.sheet?.render(true);
  ui.notifications.info(to === "creature" ? t("{name} is now a creature.", { name: actor.name }) : t("{name} is now an NPC.", { name: actor.name }));
}
