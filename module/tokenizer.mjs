/**
 * Który Tokenizer działa w świecie. Są dwa moduły tego samego autora (MrPrimate) z różnym API:
 *   - Tokenizer (vtta-tokenizer) — api.tokenizeDoc, api.autoToken, ustawienia „default-frame-…”,
 *   - Tokenizer 2 (tokenizer-2, Foundry v14) — api.openEditor, api.tokenize, ramki w przeglądarce ramek
 *     (hook „tokenizer-2.registerFrames”). API znane z modułów, które się z nim łączą (DDB Importer, Visage).
 * Gdy włączone są oba, wygrywa Tokenizer 2.
 */
export const TK1 = "vtta-tokenizer";
export const TK2 = "tokenizer-2";

/** { id, v2, api } działającego Tokenizera albo null. */
export function activeTokenizer() {
  const m2 = game.modules.get(TK2);
  if (m2?.active) return { id: TK2, v2: true, api: m2.api ?? globalThis.Tokenizer2 ?? null };
  const m1 = game.modules.get(TK1);
  if (m1?.active) return { id: TK1, v2: false, api: m1.api ?? globalThis.Tokenizer ?? null };
  return null;
}

/** Ustawienie Tokenizera albo undefined, gdy go nie ma (Tokenizer 2 nie musi mieć tych samych kluczy). */
export const tkSetting = (id, key) => { try { return game.settings.get(id, key); } catch { return undefined; } };
