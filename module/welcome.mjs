/**
 * Okno powitalne (raz dla każdego gracza, przy pierwszym wejściu po tej wersji): system działa według podręcznika
 * 1.23 (1.22 Legacy dalej do wyboru w Protokole zasad), a nasze dodatki — Wanderer's Almanac — są domyślnie wyłączone (nasz wygląd i nasze zasady
 * osobno). MG może je od razu włączyć albo przejść do ustawień.
 */
import { t } from "./i18n.mjs";
import { almanacOn, rulesOn } from "./almanac.mjs";
import { edition } from "./editions/world.mjs";

const F = "foe-rpg";
export const WELCOME_ID = "1.23-open";
const esc = s => foundry.utils.escapeHTML(String(s ?? ""));

export async function showWelcome() {
  const gm = game.user.isGM;
  const looks = almanacOn(), rules = rulesOn();
  const state = (on, label) => `<li>${esc(label)}: <b>${on ? esc(t("on")) : esc(t("off"))}</b></li>`;
  const content = `<div class="foe-whatsnew-body">
    <p>${esc(t("Fallout: Equestria now follows the 1.23 rulebook — the system's main rule set. Temporary attribute changes become roll bonuses, earth ponies and donkeys get their new racial abilities. The 1.22 rulebook (Legacy) stays available."))}</p>
    <p>${esc(t("Rules in this world: {ed}.", { ed: edition() === "1.23" ? "1.23" : t("1.22 (Legacy)") }))}${gm && edition() !== "1.23" ? ` ${esc(t("You switch to 1.23 in the Rules protocol (Settings → Fallout: Equestria)."))}` : ""}</p>
    <p>${esc(t("Everything we added beyond the rulebook is in the Wanderer's Almanac add-on, off by default, in two parts:"))}</p>
    <ul>${state(looks, t("our looks (PipBuck casing and theme, sheet looks, Ditzy Doo's page for creatures, animations, sounds)"))}
      ${state(rules, t("our rules (house rules, Project Horizons, hacking minigame, terminal failures, vehicles)"))}</ul>
    <p class="hint">${esc(gm ? t("You can switch them on now or later: Settings → Fallout: Equestria → Wanderer's Almanac. Changing them reloads the game for everyone.")
      : t("The GM decides whether the Wanderer's Almanac is on in this world."))}</p></div>`;
  const buttons = gm ? [
    { action: "both", label: t("Turn on both"), icon: "fa-solid fa-book-open", default: true },
    { action: "looks", label: t("Only our looks"), icon: "fa-solid fa-palette" },
    { action: "rules", label: t("Only our rules"), icon: "fa-solid fa-scale-balanced" },
    { action: "none", label: t("Keep the rulebook"), icon: "fa-solid fa-book" }
  ] : [{ action: "ok", label: t("OK"), icon: "fa-solid fa-check", default: true }];
  const pick = await foundry.applications.api.DialogV2.wait({
    window: { title: t("Fallout: Equestria — what's new"), icon: "fa-solid fa-radiation" },
    classes: ["foe-rpg", "foe-whatsnew", ...(looks ? [] : ["skin-rulebook"])], position: { width: 560, height: "auto" },
    content, buttons, rejectClose: false
  }).catch(() => null);
  try { await game.settings.set(F, "welcomeSeen", WELCOME_ID); } catch { /* bez znaczenia */ }
  if (!gm || !pick || pick === "none") return;
  const wantLooks = pick === "both" || pick === "looks", wantRules = pick === "both" || pick === "rules";
  if (wantLooks === looks && wantRules === rules) return;
  await game.settings.set(F, "waLooks", wantLooks);
  await game.settings.set(F, "waRules", wantRules);
  game.socket?.emit?.(`system.${F}`, { kind: "protocol-reload" });
  setTimeout(() => window.location.reload(), 500);
}

export function registerWelcome() {
  game.settings.register(F, "welcomeSeen", { scope: "client", config: false, type: String, default: "" });
  Hooks.once("ready", () => {
    let seen = "";
    try { seen = game.settings.get(F, "welcomeSeen"); } catch { /* przed rejestracją */ }
    if (seen === WELCOME_ID) return;
    // po innych oknach startowych (moduły, ostrzeżenia), żeby nie zginęło pod nimi
    setTimeout(() => showWelcome(), 1500);
  });
}
