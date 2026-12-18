#!/usr/bin/env node
/**
 * Sprawdzenie naturalnej broni ras (module/natural-weapons-data.mjs). Nie trafia do paczki systemu.
 * Użycie: node tools/natural-weapons-check.mjs
 */
import fs from "node:fs";
import { RACE_NATURAL, naturalWeaponsFor, naturalPlan, HOOVES, HORN, CLAWS, HELL_CLAWS, WINGS } from "../module/natural-weapons-data.mjs";

let fail = 0;
const eq = (name, got, want) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) { fail++; console.log(`✗ ${name}: ${JSON.stringify(got)} ≠ ${JSON.stringify(want)}`); }
};

// każda nazwa jest w katalogu
const cat = JSON.parse(fs.readFileSync(new URL("../data/catalog.json", import.meta.url)));
for (const n of [HOOVES, HORN, CLAWS, HELL_CLAWS, WINGS]) eq(`catalog has ${n}`, cat.weapons.some(e => e.name === n), true);
// każda rasa z kreatora ma wpis (poza „other” — wtedy liczy się tekst)
const src = fs.readFileSync(new URL("../module/creation-data.mjs", import.meta.url), "utf8");
const block = src.slice(src.indexOf("export const RACES"), src.indexOf("}, [\"label\", \"desc\", \"notes\"]);", src.indexOf("export const RACES")));
for (const [, k] of block.matchAll(/^  (\w+): \{$/gm)) if (k !== "other") eq(`race ${k}`, Object.hasOwn(RACE_NATURAL, k), true);

eq("key wins", naturalWeaponsFor("griffin", "Earth Pony"), [CLAWS, WINGS]);
eq("other → text", naturalWeaponsFor("other", "half-griffin"), [CLAWS, WINGS]);
eq("crystal pegasus pl", naturalWeaponsFor("", "Kryształowy kucyk (pegaz)"), [HOOVES, WINGS]);
eq("alicorn pl", naturalWeaponsFor("", "Alikorn (Unity)"), [HOOVES, HORN, WINGS]);
eq("text pl", naturalWeaponsFor("", "Jednorożec (Unicorn)"), [HOOVES, HORN]);
eq("empty", naturalWeaponsFor("", ""), null);
eq("unknown", naturalWeaponsFor("", "Xenomorph"), null);

// nowa postać: wszystko do dodania
eq("new", naturalPlan([], [HOOVES, HORN]), { create: [HOOVES, HORN], remove: [] });
// jednorożec → kucyk ziemski: róg znika, kopyta zostają
eq("drop horn", naturalPlan([{ id: "a", name: HOOVES, natural: HOOVES }, { id: "b", name: HORN, natural: HORN }], [HOOVES]), { create: [], remove: ["b"] });
// ręcznie dodane kopyta z katalogu — bez dubla i bez usuwania
eq("manual kept", naturalPlan([{ id: "m", name: "Kopyta", catalog: HOOVES }], [CLAWS]), { create: [CLAWS], remove: [] });
eq("manual no dup", naturalPlan([{ id: "m", name: HOOVES, catalog: HOOVES }], [HOOVES]), { create: [], remove: [] });
// zmieniona nazwa broni automatycznej — rozpoznana po fladze
eq("renamed", naturalPlan([{ id: "r", name: "Moje kopyta", natural: HOOVES }], [HOOVES]), { create: [], remove: [] });

console.log(fail ? `naturalna broń: ${fail} błędów` : "naturalna broń: OK");
process.exit(fail ? 1 : 0);
