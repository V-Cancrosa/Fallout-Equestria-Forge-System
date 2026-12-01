# Biurko zmian — worker `foe-zmiany`

Strona-zaproszenie dla autorów i współtwórców podręczników *Fallout: Equestria RPG*: formularz zgłoszeń
zmian (bez zakładania konta), publiczna lista zgłoszeń ze statusami i panel opiekunów.
Adres: **https://foe-zmiany.vulpescancrosa.workers.dev/** (link jest też na stronie powitalnej `pages/index.html`).

## Kto za to odpowiada

- **Właściciel: czat „strona/biurko zmian”** (sesja, która to założyła). Inne czaty nie zmieniają workera,
  bazy ani sekretów bez uzgodnienia — najwyżej czytają zgłoszenia (`/api/submissions` albo zapytanie do D1).
- Na koncie Cloudflare są też workery **`rozdroza`** i **`studio`** oraz baza D1 **`rozdroza`** — to inne projekty,
  ten czat ich nie dotyka.
- Zasady z CLAUDE.md o wersji systemu obowiązują dalej: worker nie jest częścią paczki systemu i nie wymaga podbicia wersji.

## Ton strony (ważne)

W Core II v1.23 autor zastrzega: *„licensed under creative commons, share and share alike, please do not edit
without explicit permission from me (--Alex Georges, AKA RoruArcher)”*. Dlatego strona **nie zaprasza do
poprawiania podręcznika** — zbiera zmiany tylko do adaptacji na Foundry i wprost mówi, że książki należą do autorów.
Do Alexa strona nie zwraca się imiennie (poza podziękowaniem jako autorowi); imienne zaproszenie idzie osobno, po kontakcie.

## Pliki

| Plik | Co |
|---|---|
| `worker.js` | cały worker (moduł ES, bez budowania) |
| `schema.sql` | tabela `submissions` w D1 |
| `wrangler.toml` | konfiguracja na wypadek wdrażania z `wrangler deploy` |

Statusy: `new` → `accepted` (czeka) → `in_system` (w notatce numer PR) albo `rejected` (w notatce powód).

## Jak przenosić zgłoszenia do systemu

1. Odczyt: `GET /api/submissions?status=accepted` (publiczny JSON, bez kontaktu) albo zapytanie do D1 `foe-zmiany`.
2. Zmiana w systemie zwykłym PR („Do wydania: wymaga podbicia wersji”).
3. W panelu `/admin` (albo UPDATE w D1): status `in_system`, notatka „PR #…”.

## Sekrety i zmienne (ustawiane w Cloudflare, nie w repo)

- `ADMIN_PASSWORD` — hasło do `/admin` (login dowolny).
- `IP_SALT` — sól do skrótu adresu IP (limit 5 zgłoszeń na godzinę z jednego adresu).
- `TURNSTILE_SITEKEY` (zmienna) + `TURNSTILE_SECRET` (sekret) — captcha Cloudflare; bez nich formularz działa bez captchy.

## Kamienie milowe

- [x] 2026-12-01 — ustalenia: osobna strona-zaproszenie na Cloudflare (bez kont), EN + PL, ogólne zaproszenie.
- [x] 2026-12-01 — materiały na Dysku: Core I v1.23 (kompletny), Core II v1.23 (niekompletny, od s. 451),
      Book 2 *Races, Relics and Rituals* v2.01 (docx). Do repo jeszcze nie trafiły (sieć sesji blokuje Dysk).
- [x] 2026-12-01 — worker, schemat, test lokalny (atrapa D1 na node:sqlite), zrzuty telefon/komputer.
- [ ] Wdrożenie: baza D1 `foe-zmiany`, worker, sekrety, Turnstile — po zgodzie użytkownika.
- [ ] Następny krok (osobny PR): `podrecznik/ZMIANY-1.23.md` — różnice 1.22 → 1.23 i spis Book 2.
