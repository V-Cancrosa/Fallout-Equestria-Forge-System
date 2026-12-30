/** Wspólne klucze kreatora i modelu postaci, bez zależności od klas Foundry. */
import { tmap, N_ } from "./i18n.mjs";

export const ATTRS = {
  str: "Strength", per: "Perception", end: "Endurance", cha: "Charisma",
  int: "Intelligence", agi: "Agility", luck: "Luck"
};

// Umiejętności z Core Rulebook v1.22 (w kolejności S.P.E.C.I.A.L.)
export const SKILLS = {
  dig:        { label: "Dig",            attr: "str", racial: true },
  melee:      { label: "Melee",          attr: "str" },
  energy:     { label: "Energy Weapons", attr: "per" },
  explosives: { label: "Explosives",     attr: "per" },
  lockpick:   { label: "Lockpicking",    attr: "per" },
  bigGuns:    { label: "Battle Saddles / Big Guns", attr: "end" },
  survival:   { label: "Survival",       attr: "end" },
  unarmed:    { label: "Unarmed",        attr: "end" },
  mercantile: { label: "Mercantile",     attr: "cha" },
  speech:     { label: "Speechcraft",    attr: "cha" },
  magic:      { label: "Magic",          attr: "int", racial: true, choice: ["cha", "int"] },
  medicine:   { label: "Medicine",       attr: "int" },
  repair:     { label: "Repair",         attr: "int" },
  science:    { label: "Science",        attr: "int" },
  flight:     { label: "Flight",         attr: "agi", racial: true },
  smallGuns:  { label: "Firearms / Small Guns", attr: "agi" },
  sneak:      { label: "Sneak",          attr: "agi" }
};

export const LOCATIONS = tmap({
  head: N_("Head"), torso: N_("Torso"), flLeg: N_("Left foreleg"), frLeg: N_("Right foreleg"),
  rlLeg: N_("Left hindleg"), rrLeg: N_("Right hindleg"), wings: N_("Wings"), horn: N_("Horn")
});
