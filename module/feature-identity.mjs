/** Zasady rozpoznają zapisany wpis, a karta nadal pokazuje nazwę nadaną przez gracza. */
import { TRAITS, HINDRANCES } from "./creation-data.mjs";

const names = new Map();
for (const [kind, entries] of [["trait", TRAITS], ["hindrance", HINDRANCES]]) {
  for (const [key, def] of Object.entries(entries)) names.set(`${kind}:${key}`, def.label);
}

export function featureName(item) {
  const flags = item?.flags?.["foe-rpg"];
  const perk = (flags?.perk ?? item?.getFlag?.("foe-rpg", "perk"))?.name;
  if (typeof perk === "string" && perk.trim()) return perk.trim();
  const label = names.get(flags?.source);
  if (label) return label;
  if (typeof flags?.cyber === "string" && flags.cyber.trim()) return flags.cyber.trim();
  // Własne i starsze wpisy mogą nie mieć identyfikatora w katalogu.
  return String(item?.name ?? "");
}

export function hasFeature(actor, re) {
  return (actor?.items ?? []).some(i => i.type === "feature" && i.system?.active !== false && re.test(featureName(i)));
}
