/**
 * Publiczny interfejs odczytu dla modułów (game.foe.api.v1, po init).
 * Nowe pola dodajemy do v1, zmiany niezgodne wymagają osobnej wersji.
 * Bez enumeracji dokumentów, sieci ani przechowywania stanu konsumenta.
 */
import { ATTRS } from "./data.mjs";
import { skinOf, skinPaint } from "./skins.mjs";
import { taintState } from "./taint.mjs";
import { hitTableFor, tableLocations } from "./combat.mjs";

export const api = Object.freeze({
  v1: Object.freeze({
    ATTRS: Object.freeze({ ...ATTRS }),
    skinOf, skinPaint, taintState, hitTableFor, tableLocations
  })
});
