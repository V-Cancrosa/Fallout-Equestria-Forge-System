/**
 * Rzeczy wyniesione z systemu do osobnych modułów (0.93.0):
 *   - stół do gry (blackjack, Texas Hold'em) → moduł Games Galore (działa w każdym systemie),
 *   - synchronizacja z HUB-em graczy → moduł FoE-Hub.
 * Typ aktora „casino” zostaje w system.json (bez kodu), żeby Games Galore mógł przenieść stare stoły razem z tokenami.
 * Gdy świat ma stare stoły albo adres HUB-a, a modułu brak — MG dostaje wskazówkę, co zainstalować.
 */
import { t } from "./i18n.mjs";

const F = "foe-rpg";
export const GAMES_GALORE = "https://github.com/V-Cancrosa/Games-Galore/releases/latest/download/module.json";
export const FOE_HUB = "https://github.com/V-Cancrosa/FoE-Hub/releases/latest/download/module.json";

const active = id => !!game.modules?.get(id)?.active;

/** Ustawienie świata zapisane wcześniej przez system (jego rejestracji już nie ma); "" — brak. */
function oldWorldSetting(key) {
  try {
    const doc = game.settings.storage.get("world")?.getSetting?.(`${F}.${key}`);
    const raw = doc?._source?.value ?? doc?.value;
    const v = typeof raw === "string" ? JSON.parse(raw) : raw;
    return typeof v === "string" ? v.trim() : "";
  } catch { return ""; }
}

/** Co MG powinien doinstalować: [{ id, name, manifest, why }]. */
export function missingModules({ oldTables = 0, hubUrl = "", galore = false, hub = false } = {}) {
  const out = [];
  if (oldTables > 0 && !galore) out.push({ id: "games-galore", name: "Games Galore", manifest: GAMES_GALORE, why: "tables" });
  if (hubUrl && !hub) out.push({ id: "foe-hub", name: "FoE-Hub", manifest: FOE_HUB, why: "hub" });
  return out;
}

export function registerMovedOut() {
  Hooks.once("ready", () => {
    if (!game.user?.isGM) return;
    const missing = missingModules({
      oldTables: game.actors?.filter(a => a.type === "casino").length ?? 0,
      hubUrl: oldWorldSetting("hubUrl"),
      galore: active("games-galore"),
      hub: active("foe-hub")
    });
    for (const m of missing) {
      const why = m.why === "tables"
        ? t("The gaming tables moved to the Games Galore module. Install it (manifest: {url}) and turn it on — your tables move over by themselves, with their tokens.", { url: m.manifest })
        : t("The player hub sync moved to the FoE-Hub module. Install it (manifest: {url}) and turn it on — the hub address and key move over by themselves.", { url: m.manifest });
      ui.notifications.warn(why, { permanent: true });
    }
  });
}
