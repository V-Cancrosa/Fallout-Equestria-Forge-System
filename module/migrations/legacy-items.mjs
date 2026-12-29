/** Pięć historycznych aktualizacji. Zachowujemy klucze, zakres dokumentów oraz kolejność wersji. */
import { applyNaturalWeapons } from "../natural-weapons-sync.mjs";
import { specialsFrom, iconUpdates, iconMap } from "../catalog-data.mjs";

const F = "foe-rpg";
const active = () => game.user?.isGM && game.users?.activeGM?.isSelf === true;
const catalogName = item => item.getFlag(F, "catalog");

/** v0.6. Puste zestawy efektów nie wymagają ponownego zapisu. */
function weaponSpecials(cat) {
  const weapons = new Map(cat.weapons.map(e => [e.name, e]));
  return items => {
    const updates = [];
    for (const i of items) {
      if (i.type !== "weapon" || Object.values(i.system.specials ?? {}).some(Boolean)) continue;
      const entry = weapons.get(catalogName(i));
      if (!entry) continue;
      const specials = specialsFrom(entry);
      if (Object.values(specials).some(Boolean)) updates.push({ _id: i.id, "system.specials": specials });
    }
    return updates;
  };
}

/** v0.42. Nie zmieniaj ręcznie nadanych właściwości innych broni. */
const shock = items => items.filter(i => i.type === "weapon" && /\bShock (Pistol|Rifle)\b/.test(catalogName(i) ?? "")
    && !i.system.specials?.shock)
  .map(i => ({ _id: i.id, "system.specials.shock": true, "system.specials.disintegrate": "" }));

/** v0.68. Uzupełnij tylko brakujący efekt. Sam tekst obrażeń nie identyfikuje IC-5. */
function armorAndPistol(cat) {
  const effects = new Map(cat.armor.map(e => [e.name, (e.effects ?? []).filter(x => x.type === "fireDt")]));
  return items => {
    const updates = [];
    for (const i of items) {
      if (i.type === "armor") {
        const extra = effects.get(catalogName(i));
        const current = i.system.effects ?? [];
        if (extra?.length && !current.some(x => x.type === "fireDt")) {
          updates.push({ _id: i.id, "system.effects": [...current, ...extra] });
        }
      } else if (i.type === "weapon" && i.system.damage === "5d8 5d6" && catalogName(i) === "IC-5 5.56mm Pistol") {
        updates.push({ _id: i.id, "system.damage": "5d8" });
      }
    }
    return updates;
  };
}

function* actors(includeTokens) {
  yield* game.actors;
  if (!includeTokens) return;
  for (const scene of game.scenes) for (const token of scene.tokens) {
    if (!token.actorLink && token.actor) yield token.actor;
  }
}

// Anulowany przez hook zapis może zwrócić mniej dokumentów bez błędu sieci.
function checkSaved(changes, result) {
  const saved = new Set(result?.map(doc => doc.id));
  if (changes.some(change => !saved.has(change._id))) throw new Error("Incomplete legacy document update");
}

async function apply(itemsFor, { tokens = true, actorsFor = null } = {}) {
  for (const actor of actors(tokens)) {
    const changes = itemsFor(actor.items.contents);
    if (!changes.length) continue;
    if (!active()) return false;
    checkSaved(changes, await actor.updateEmbeddedDocuments("Item", changes));
  }
  const world = itemsFor(game.items.contents);
  if (!active()) return false;
  if (world.length) checkSaved(world, await Item.implementation.updateDocuments(world));
  if (actorsFor) {
    const changes = actorsFor(game.actors.contents);
    if (!active()) return false;
    if (changes.length) checkSaved(changes, await Actor.implementation.updateDocuments(changes));
  }
  return true;
}

/**
 * Jeden wykonawca i jeden zapis naraz. Po błędzie lub zmianie MG pozostaw flagę otwartą.
 * Ponowny start ocenia aktualny stan, bez powtarzania zapisanych już poprawek.
 */
export async function migrateLegacyItems(loadCatalog) {
  if (!active()) return;
  const jobs = [
    ["specialsMigrated", async () => apply(weaponSpecials(await loadCatalog()), { tokens: false })],
    ["shockMigrated", () => apply(shock)],
    ["listIconsMigrated", async () => {
      const icons = iconMap(await loadCatalog());
      const update = docs => iconUpdates(docs, icons);
      return apply(update, { actorsFor: update });
    }],
    ["armorFireMigrated", async () => apply(armorAndPistol(await loadCatalog()))],
    ["naturalWeaponsMigrated", async () => {
      for (const actor of game.actors) {
        if (!active()) return false;
        if (!await applyNaturalWeapons(actor, "", loadCatalog, { startup: true, canWrite: active })) return false;
      }
      return true;
    }]
  ];
  for (const [key, run] of jobs) {
    if (!active()) return;
    if (game.settings.get(F, key)) continue;
    if (!await run() || !active()) return;
    await game.settings.set(F, key, true);
  }
}
