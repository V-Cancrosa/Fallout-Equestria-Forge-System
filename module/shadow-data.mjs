/**
 * Magia cieni i podmieńcy — czyste zasady (bez Foundry, do testów).
 *
 * Z podręcznika v1.22 (s. 35, 574):
 *   - Shadowflash (cecha kucyka nietoperzowego, 1 pkt, nie z Young): działa jak Teleportation I (10×INT ft), ale tylko
 *     na siebie i trzymane przedmioty; pula „strain cieni” = AGI + PER + 2, koszt 2, odnawia się 1 na godzinę;
 *     nie działa na nią tłumienie magii; rzut Flight MFD ½ przy uniku (sukces = unik udany), ¾ w innych sytuacjach;
 *     nie zachowuje pędu,
 *   - Sonic Screech kucyków nietoperzowych: 3d12, kryt. x1, SATS 40, przedział 10 ft (maks. 30), +2d12 przeciw maszynom
 *     i pancerzom wspomaganym, ignoruje pancerz (chyba że cel jest w szczelnym pancerzu); celowanie Energy Weapons,
 *   - Shadow Form (Czarna Księga): forma cienia — 4 kroki MFD do skradania w cieniu, przeskok między cieniami do 40 ft.
 *
 * Podmieńcy — Księga 2 (Races, Relics and Rituals v2.01, szkic):
 *   - miłość liczona w dniach sytości: maks. 14 (królowa 4× tyle, ale zużywa 2 dziennie),
 *   - żerowanie: Speechcraft MFD ½, sukces = 1d6 dni (królowa 1d3); potem głód jak u innych ras,
 *   - przemiana: Magic MFD 1 (celowo niedokładna ¾), 1 akcja, 1 strain; utrzymanie nic nie kosztuje,
 *   - głód: Księga 2 odsyła do zasad głodowania; system daje −1 krok do rzutów END i CHA (nasze uproszczenie),
 *   - wykrycie przebrania: rzut PER obserwatora z MFD wg znajomości (jak przy Voice Alteration, s. 316).
 */
import { BAT_PONY } from "./race-names.mjs";
import { t, tfields } from "./i18n.mjs";
const F = "foe-rpg";
const flags = actor => actor?.flags?.[F] ?? {};
const featureNamed = (actor, re) => (actor?.items ?? []).some(i => i.type === "feature" && i.system?.active !== false && re.test(i.name));

export const isBatPony = actor => BAT_PONY.test(String(actor?.system?.race ?? ""));
export const isChangeling = actor => /podmie|changeling/i.test(String(actor?.system?.race ?? ""));
export const hasShadowflash = actor => featureNamed(actor, /shadowflash/i);
export const hasShadowForm = actor => featureNamed(actor, /shadow form|forma cienia/i);

/** Pula strainu cieni: maks. AGI + PER + 2; zużyte punkty wracają 1 na godzinę czasu gry. */
export function shadowState(actor, now = globalThis.game?.time?.worldTime ?? 0) {
  const a = actor?.system?.attributes ?? {};
  const max = (a.agi?.total ?? 0) + (a.per?.total ?? 0) + 2;
  const f = flags(actor).shadow ?? {};
  const back = Math.max(0, Math.floor((now - (Number(f.at) || 0)) / 3600));
  const spent = Math.max(0, (Number(f.spent) || 0) - back);
  return { max, spent, value: Math.max(0, max - spent), nextIn: spent ? 3600 - ((now - (Number(f.at) || 0)) % 3600) : 0 };
}

/** Flaga po wydaniu punktów (zapisuje stan „teraz”, żeby odnawianie liczyło się od tej chwili). */
export function spendShadow(state, cost, now) {
  return { spent: Math.min(state.max, state.spent + cost), at: now };
}

export const SHADOW_MODES = tfields({
  dodge: { label: "Dodge (Shadowflash)", mfd: "1/2", cost: 2, note: "success = an automatic successful dodge; a reaction, no action" },
  teleport: { label: "Teleport (Shadowflash)", mfd: "3/4", cost: 2, note: "up to 10×INT ft, only you and held items; momentum is lost" },
  warp: { label: "Shadow jump (Shadow Form)", mfd: "3/4", cost: 0, note: "up to 40 ft, only between shadows (depends on the light)" }
}, ["label", "note"]);

/** Sonic Screech jako broń (dane przedmiotu). */
export function sonicScreechItem() {
  return {
    name: "Sonic Screech", type: "weapon", img: "systems/foe-rpg/icons/energy.svg",
    system: {
      skill: "energy", kind: "special", damage: "3d12", shots: 1, satsCost: 40, ammo: { value: 0, max: 0 }, ammoType: "", reload: "",
      range: t("10 ft (max. 30)"), rangeInc: 10, crit: "x1", ignoreDT: 0, flat: false, armorless: true,
      description: `<p>${t("A bat pony's ultrasonic screech (p. 35). +2d12 against machines and power armor. Ignores armor completely unless the target is in fully sealed armor (then uncheck it when applying). Range max. 30 ft.")}</p>`
    },
    flags: { [F]: { racial: "sonicScreech" } }
  };
}

// ---------- podmieńcy (Księga 2) ----------
export const isQueen = actor => featureNamed(actor, /changeling queen|królowa podmieńców/i);   // pl-ok: nazwa cechy
/** Miłość w dniach sytości: maks. 14 (królowa 56), zużycie 1 dziennie (królowa 2). */
export function loveState(actor) {
  const queen = isQueen(actor);
  const max = queen ? 56 : 14;
  const f = flags(actor).love ?? {};
  const value = Math.max(0, Math.min(max, f.value ?? max));
  return { max, value, starving: value <= 0, day: Number(f.day) || 0, queen, perDay: queen ? 2 : 1, feed: queen ? "1d3" : "1d6" };
}
export const disguiseOf = actor => flags(actor).disguise ?? null;

/** Ile dni utrzymania minęło od ostatniego rozliczenia (1 miłość / dzień). */
export function upkeepDays(state, now) {
  const today = Math.floor(now / 86400);
  return { today, days: state.day ? Math.max(0, today - state.day) : 0 };
}

/** Efekty stanu podmieńca do actorEffects: głód miłości. */
export function changelingEffects(actor) {
  if (!isChangeling(actor)) return [];
  // liczone przed atrybutami (actorEffects na początku przygotowania danych) — tylko z zapisanej wartości
  if ((flags(actor).love?.value ?? 1) > 0) return [];
  return [{ type: "basedStep", target: "end,cha", value: -1, when: "", source: t("Love hunger (changeling)"), id: "love.hunger" }];
}

/** MFD wykrycia przebrania wg znajomości z oryginałem (s. 316: zna blisko — 1; widział raz krótko — kryt.). */
export const FAMILIARITY = tfields({
  intimate: { label: "Knows the original very well", mfd: "1" },
  friend: { label: "Knows the original well", mfd: "3/4" },
  acquaint: { label: "Knows the original by sight", mfd: "1/2" },
  met: { label: "Met the original a few times", mfd: "1/4" },
  once: { label: "Saw the original once, briefly", mfd: "1/10" }
}, ["label"]);
