/**
 * Stwory (typ aktora „creature”): zwierzęta, mutanty, rośliny, stworzenia magiczne, roboty i dzikie ghule
 * z bestiariusza (podręcznik s. 490–576). Te same dane co NPC (atrybuty, strefy trafień, broń), ale zwarta karta
 * „strona z The Wasteland Survival Guide” Ditzy Doo — bez kreatora, poziomów, przetrwania i PipBucka.
 * Czyste funkcje, bez Foundry.
 */
import { N_ } from "./i18n.mjs";

/** Rodzaje z bestiariusza, które tworzą Stwora; „faction” (kucyki, frakcje) i „other” (rasy grywalne) — NPC. */
export const CREATURE_KINDS = new Set(["animal", "plant", "magic", "robot", "ghoul"]);

/** Typ aktora dla wpisu bestiariusza. */
export const bestiaryType = entry => (CREATURE_KINDS.has(entry?.kind) ? "creature" : "npc");

/**
 * Czy NPC może stać się Stworem: stwór z bestiariusza albo ghul (dziczeje — s. 611). Alikorny, piekielne psy,
 * podmieńce i inne rasy grywalne zostają co najwyżej NPC.
 * kind — rodzaj z bestiariusza (jeśli NPC stamtąd pochodzi), race — rasa z karty.
 */
export function canBecomeCreature({ kind = "", race = "" } = {}) {
  if (CREATURE_KINDS.has(kind)) return true;
  if (kind) return false;
  return /ghoul|ghul/i.test(String(race));
}

/**
 * Rady Ditzy Doo pisane kredą na tabliczce (Ditzy jest ghulem bez języka — tabliczka kredowa, s. 85).
 * To nasz dodatek fabularny, nie zasady z podręcznika. [wzorzec nazwy, rada] — pierwsza pasująca wygrywa.
 */
const TIPS = [
  [/radroach/i, N_("Stomp it. Then cook it. Good protein!")],
  [/radscorpion/i, N_("Watch the TAIL! The claws grab, the stinger finishes.")],
  [/scorposprite/i, N_("Bad idea. BAD. Don't keep one as a pet.")],
  [/bloatsprite/i, N_("Don't let it close. Don't let it INSIDE.")],
  [/parasprite/i, N_("Run. A swarm leaves only bones.")],
  [/\bant\b.*\bworker\b|\bworker\b.*\bant\b/i, N_("Leave her be. She's only working… until she calls her friends.")],
  [/\bant\b/i, N_("Never fight ants in a tunnel. Never.")],
  [/manticore/i, N_("Three ends. All of them bite. Count them.")],
  [/mirelurk/i, N_("The shell is hard. The face isn't.")],
  [/mole rat/i, N_("Small, angry, many. Look DOWN.")],
  [/yao guai/i, N_("Don't run. It's faster than you.")],
  [/radigator/i, N_("Stay out of the water. Just stay out.")],
  [/brahmin/i, N_("Two heads, one brain. Good milk. Muffins are better.")],
  [/hydra/i, N_("More heads than you have bullets. Bring more bullets.")],
  [/timberwolf/i, N_("Sticks and stones. Keep a fire going at night.")],
  [/turret/i, N_("Find the IFF chip. Or find another way around.")],
  [/spritebot/i, N_("Mostly harmless. Mostly. Turn the music down?")],
  [/glowing/i, N_("If it glows, back off. Rads!")],
  [/ghoul|reaver|lost herd/i, N_("They were ponies once. Don't stay to remember.")]
];
const KIND_TIP = {
  animal: N_("Hungry things don't negotiate. Keep moving."),
  plant: N_("If a tree looks at you, it's not a tree."),
  magic: N_("Magic critters never read this guide. Be careful."),
  robot: N_("Robots don't get tired. You do. Find cover."),
  ghoul: N_("Aim for the head. Always the head.")
};

/** Rada Ditzy (klucz tłumaczenia) dla stwora: nazwa albo rodzaj; pusty napis — brak rady. */
export function ditzyTip(name, kind) {
  for (const [re, tip] of TIPS) if (re.test(String(name ?? ""))) return tip;
  return KIND_TIP[kind] ?? KIND_TIP.animal;
}

/** Wszystkie rady (do sprawdzania tłumaczeń). */
export const ALL_TIPS = [...TIPS.map(([, tip]) => tip), ...Object.values(KIND_TIP)];
