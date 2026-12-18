/**
 * Fonty Equestria (Pip-Matrix, Stencil Pustkowi) — przełącznik klienta „Fonty systemu”.
 * Ustawia body[data-foe-font]; style w styles/fonts-equestria.css.
 * Klucz dopisujemy do kategorii „Wygląd i dźwięk” w centrum ustawień tutaj, nie w settings-hub.mjs.
 */
import { CATEGORIES } from "./settings-hub.mjs";

const look = CATEGORIES.find(c => c.id === "look");
if (look && !look.keys.includes("systemFonts")) look.keys.splice(Math.max(0, look.keys.indexOf("crtEffect") + 1), 0, "systemFonts");

Hooks.once("init", () => {
  const apply = () => {
    document.body.dataset.foeFont = game.settings.get("foe-rpg", "systemFonts");
  };
  game.settings.register("foe-rpg", "systemFonts", {
    name: "System fonts",
    hint: "Equestria: Pip-Matrix on PipBuck and terminal screens, Stencil on the other looks. Classic: the previous fonts (VT323 and IBM Plex Mono).",
    scope: "client",
    config: true,
    type: String,
    choices: { equestria: "Equestria (Pip-Matrix, Stencil)", classic: "Classic (VT323, Plex Mono)" },
    default: "equestria",
    onChange: apply
  });
  apply();
});
