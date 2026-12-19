# Tłumaczenia od społeczności (Łącznościówka)

Odwiedzający stronę systemu (pokój **Łącznościówka**) proponują tłumaczenia tekstów systemu i głosują na cudze wersje.
Propozycje zbiera serwer na Cloudflare (`cloudflare/lacznosc/`, Worker `foe-lacznosc` + baza D1 `foe-tlumaczenia`).

Raz w tygodniu `.github/workflows/tlumaczenia.yml` pobiera najlepszą wersję każdego tekstu i otwiera albo odświeża
**jeden** zbiorczy PR z plikami `tlumaczenia/<język>.json` (`{ "angielski klucz z lang/pl.mjs": "tłumaczenie" }`).
Scalenie tego PR to moderacja. Folder leży poza paczką systemu, więc nie wymaga podbicia wersji.

System na razie obsługuje tylko `en` i `pl`; włączenie kolejnych języków to osobna praca.
