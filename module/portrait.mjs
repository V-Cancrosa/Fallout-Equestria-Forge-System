import { activeTokenizer, tkSetting } from "./tokenizer.mjs";

/**
 * Portret na kartach aktorów (akcja „portrait”). Z modułem Tokenizer (vtta-tokenizer albo Tokenizer 2): kliknięcie otwiera Tokenizer,
 * Shift + klik — zwykły wybór pliku (albo odwrotnie, gdy w Tokenizerze wyłączono klikanie w awatar). Bez Tokenizera —
 * wybór pliku. Portret celowo nie ma data-edit: Tokenizer podpina się pod takie obrazki sam, a przy kartach
 * ApplicationV2 Shift + klik otwierało wtedy dwa okna wyboru pliku naraz.
 */

/**
 * Tokenizer, jeśli moduł działa i ten użytkownik może go używać (jak w samym Tokenizerze): { id, open(doc) } albo null.
 * Tokenizer 2 sam wstrzymuje zapis gracza do akceptacji MG, więc tu nie ma dodatkowej blokady.
 */
export function tokenizerApi() {
  const tk = activeTokenizer();
  const api = tk?.api;
  if (!api) return null;
  if (!game.user.can("FILES_UPLOAD") && tkSetting(tk.id, "disable-player")) return null;
  if (tk.v2) return typeof api.openEditor === "function" ? { id: tk.id, open: doc => api.openEditor(doc.actor ?? doc) } : null;
  return typeof api.tokenizeDoc === "function" ? { id: tk.id, open: doc => api.tokenizeDoc(doc) } : null;
}

/**
 * Czy kliknięcie otwiera Tokenizer. globalDisabled — „disable-avatar-click” (świat),
 * userChoice — „disable-avatar-click-user”: "global" (jak świat), "tokenizer" albo "default" (wybór pliku).
 */
export function wantsTokenizer(shift, globalDisabled, userChoice) {
  const disabled = !userChoice || userChoice === "global" ? !!globalDisabled : userChoice === "default";
  return disabled ? !!shift : !shift;
}

/** Akcja karty: `this` to karta (ApplicationV2). */
export async function onPortrait(event, target) {
  const actor = this.document;
  if (!this.isEditable) return;
  const tk = tokenizerApi();
  if (tk && wantsTokenizer(event?.shiftKey, tkSetting(tk.id, "disable-avatar-click"), tkSetting(tk.id, "disable-avatar-click-user"))) {
    // token niepołączony z aktorem: Tokenizer edytuje obrazek tego tokena (Tokenizer 2 dostaje aktora tokena)
    return tk.open(actor.isToken && actor.token ? { actor, token: actor.token } : actor);
  }
  const FP = foundry.applications.apps.FilePicker.implementation;
  return new FP({
    type: "image",
    current: actor.img,
    top: (this.position?.top ?? 0) + 40,
    left: (this.position?.left ?? 0) + 10,
    callback: path => {
      if (target) target.src = path;
      return actor.update({ img: path });
    }
  }).browse();
}
