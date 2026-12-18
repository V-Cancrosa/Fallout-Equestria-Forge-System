/**
 * Naturalna broń na karcie (Hooves, Horn(s), Claws): dochodzi sama przy tworzeniu postaci/NPC i przy zmianie rasy.
 * Logika „co komu” — natural-weapons-data.mjs; statystyki z katalogu (data/catalog.json).
 *
 * Broń dodana tutaj ma flagę foe-rpg.natural (nazwa z katalogu). Przy zmianie rasy znika tylko taka broń, jeśli nowa rasa
 * jej nie ma; broń dodana ręcznie zostaje i nie jest dublowana.
 */
import { loadCatalog } from "./catalog.mjs";
import { weaponItem } from "./catalog-data.mjs";
import { naturalWeaponsFor, naturalPlan } from "./natural-weapons-data.mjs";

const F = "foe-rpg";
const TYPES = new Set(["character", "npc"]);

/** Dopasowuje naturalną broń do rasy aktora. raceKey — klucz z kreatora (gdy jest), inaczej rasa z karty. */
export async function syncNaturalWeapons(actor, raceKey = "") {
  if (!actor || !TYPES.has(actor.type) || actor.pack || !actor.isOwner) return;
  const wanted = naturalWeaponsFor(raceKey, actor.system?.race);
  if (!wanted) return;                       // rasa nieznana albo pusta — nic nie ruszamy
  const items = actor.items.filter(i => i.type === "weapon").map(i => ({
    id: i.id, name: i.name, catalog: i.getFlag(F, "catalog") ?? "", natural: i.getFlag(F, "natural") ?? ""
  }));
  const { create, remove } = naturalPlan(items, wanted);
  if (remove.length) await actor.deleteEmbeddedDocuments("Item", remove);
  if (!create.length) return;
  const cat = await loadCatalog().catch(() => null);
  const data = create.map(n => cat?.weapons?.find(e => e.name === n)).filter(Boolean).map(e => {
    const d = weaponItem(e);
    d.flags[F].natural = e.name;
    return d;
  });
  if (data.length) await actor.createEmbeddedDocuments("Item", data);
}

export function registerNaturalWeapons() {
  game.settings.register(F, "naturalWeaponsMigrated", { scope: "world", config: false, type: Boolean, default: false });

  // nowy aktor z rasą (np. import, kopia) — kreator dodaje broń sam, po wyborze rasy
  Hooks.on("createActor", (actor, options, userId) => {
    if (userId === game.user.id) syncNaturalWeapons(actor).catch(err => console.error("foe-rpg | natural weapons", err));
  });
  // rasa zmieniona na karcie
  Hooks.on("updateActor", (actor, changes, options, userId) => {
    if (userId !== game.user.id || options.foeCreator || !foundry.utils.hasProperty(changes, "system.race")) return;
    syncNaturalWeapons(actor).catch(err => console.error("foe-rpg | natural weapons", err));
  });
  // jednorazowo (MG): postacie i NPC sprzed tej wersji dostają naturalną broń swojej rasy
  Hooks.once("ready", async () => {
    if (!game.user.isGM || game.settings.get(F, "naturalWeaponsMigrated")) return;
    for (const a of game.actors) {
      try { await syncNaturalWeapons(a); } catch (err) { console.error("foe-rpg | natural weapons", a.name, err); }
    }
    await game.settings.set(F, "naturalWeaponsMigrated", true);
  });
}
