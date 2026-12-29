/** Wspólny zapis dla kreatora, edycji karty i uzupełnienia starszych dokumentów. */
import { weaponItem } from "./catalog-data.mjs";
import { naturalWeaponsFor, naturalPlan } from "./natural-weapons-data.mjs";

const F = "foe-rpg";
const TYPES = new Set(["character", "npc"]);

function plan(actor, wanted) {
  const weapons = Array.from(actor.items).filter(i => i.type === "weapon").map(i => ({
    id: i.id, name: i.name, catalog: i.getFlag(F, "catalog") ?? "", natural: i.getFlag(F, "natural") ?? ""
  }));
  return naturalPlan(weapons, wanted);
}

// Jeden łańcuch na dokument i klienta. Po błędzie następne wywołanie ocenia stan od nowa.
const running = new WeakMap();
export async function applyNaturalWeapons(actor, raceKey, loadCatalog, options = {}) {
  if (!actor || !TYPES.has(actor.type) || actor.pack) return true;
  const race = actor.system?.race;
  const run = () => reconcile(actor, raceKey, race, loadCatalog, options);
  const previous = running.get(actor);
  const pending = previous ? previous.then(run, run) : run();
  running.set(actor, pending);
  try { return await pending; }
  finally { if (running.get(actor) === pending) running.delete(actor); }
}

/** Na starcie tylko uzupełniamy braki. Usuwanie po zmianie rasy pozostaje zadaniem edytora. */
async function reconcile(actor, raceKey, race, loadCatalog, { startup = false, canWrite = () => true }) {
  const wanted = naturalWeaponsFor(raceKey, race);
  if (!wanted) return true;
  const current = () => canWrite() && actor.isOwner && actor.system?.race === race;
  if (!current()) return false;
  if (plan(actor, wanted).create.length) {
    let catalog;
    try { catalog = await loadCatalog(); }
    catch (err) {
      if (startup) throw err;
      console.error("foe-rpg | natural weapons catalog", err);
      return false;
    }
    // Ktoś mógł dodać przedmiot ręcznie albo zmienić rasę podczas pobierania katalogu.
    if (!current()) return false;
    const entries = plan(actor, wanted).create.map(n => catalog?.weapons?.find(e => e.name === n));
    if (entries.some(e => !e)) {
      if (startup) throw new Error("Missing natural weapon in catalog");
      console.error("foe-rpg | missing natural weapon in catalog");
      return false;
    }
    if (entries.length) {
      const data = entries.map(e => {
        const d = weaponItem(e);
        d.flags[F].natural = e.name;
        return d;
      });
      await actor.createEmbeddedDocuments("Item", data);
      if (!current()) return false;
      if (plan(actor, wanted).create.length) {
        if (startup) throw new Error("Incomplete natural weapon update");
        return false;
      }
    }
  }
  if (!startup) {
    const { remove } = plan(actor, wanted);
    if (remove.length) await actor.deleteEmbeddedDocuments("Item", remove);
  }
  return true;
}
