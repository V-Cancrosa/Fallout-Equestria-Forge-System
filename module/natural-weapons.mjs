/**
 * Naturalna broń na karcie (Hooves, Horn(s), Claws): dochodzi sama przy tworzeniu postaci/NPC i przy zmianie rasy.
 * Logika „co komu” — natural-weapons-data.mjs; statystyki z katalogu (data/catalog.json).
 *
 * Broń dodana tutaj ma flagę foe-rpg.natural (nazwa z katalogu). Przy zmianie rasy znika tylko taka broń, jeśli nowa rasa
 * jej nie ma; broń dodana ręcznie zostaje i nie jest dublowana.
 */
import { loadCatalog } from "./catalog.mjs";
import { applyNaturalWeapons } from "./natural-weapons-sync.mjs";

const F = "foe-rpg";

/** Klucz z kreatora ma pierwszeństwo przed tekstem na karcie. */
export async function syncNaturalWeapons(actor, raceKey = "") {
  await applyNaturalWeapons(actor, raceKey, loadCatalog);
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
  // Starsze postacie uzupełnia wspólna kolejka w migrations/legacy-items.mjs.
}
