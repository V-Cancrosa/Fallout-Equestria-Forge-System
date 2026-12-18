# Serwer Łącznościówki (terminal tłumacza)

Cloudflare Worker **foe-lacznosc** (`https://foe-lacznosc.vulpescancrosa.workers.dev`) + baza D1 **foe-tlumaczenia**.
Strona (pages/comms.js) wysyła tu propozycje i głosy; `.github/workflows/tlumaczenia.yml` co tydzień pobiera `/api/export`.

| ścieżka | co robi |
|---|---|
| `GET /api/stats` | ile tekstów ma propozycję w każdym języku |
| `GET /api/done?lang=` | klucze z propozycją (terminal podsuwa najpierw puste) |
| `GET /api/key?lang=&key=` | propozycje dla jednego tekstu |
| `POST /api/suggest` | `{lang, key, text, ts}` nowa propozycja |
| `POST /api/vote` | `{id, ts}` głos +1 (nie na własną, jeden na adres) |
| `GET /api/export?lang=` | najlepsza wersja na klucz |

Ochrona: Cloudflare Turnstile (sekret `TURNSTILE_SECRET`), limit 120 akcji dziennie na adres, klucz musi istnieć
w `tlumaczenia/zrodlo.json` strony, znaczniki `{…}` muszą się zgadzać. Adres IP trzymany tylko jako solony skrót (`SALT`).
Ukrycie złej propozycji: w D1 `UPDATE suggestions SET hidden = 1 WHERE id = …`.

Wdrożenie: kod z `worker.js`, schemat `schema.sql`; sekrety ustawia się w panelu Cloudflare (nie w repo).
