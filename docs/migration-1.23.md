# Migracja mechaniki FE 1.22 → 1.23

Rejestr startowy, 2026-12-22. Priorytety są propozycją kolejności prac. Nie jest to porównanie całych podręczników ani lista zmian już zatwierdzonych. Wersja zasad nie jest wersją pakietu Foundry.

## Statusy
- **Kod obecny**: znaleziono implementację, nie potwierdzono zgodności ze źródłem.
- **Do audytu**: brak dostatecznej weryfikacji kodu lub źródła.
- **BRAK/MISSING**: potwierdzony brak kompletnej reguły w materiale źródłowym; nie dopisywać.
- **Zweryfikowane**: kompletne źródło, zgodny kod, adekwatne wykonane testy; zapisać dowody. Żaden wpis startowy nie otrzymuje tego statusu.
- **Almanach**: autorskie rozszerzenie/House Rule; nie jest dowodem oficjalnej reguły.

## Backlog
| ID | Obszar | Stan wyjściowy | Co sprawdzić | Priorytet |
|---|---|---|---|---|
| MIG-01 | Profile edycji | Kod obecny: edition.mjs, protocol.mjs, almanac.mjs | Wybór świata, przeliczenie, fallback, brak cichej zmiany edycji | P0 |
| MIG-02 | Tymczasowe atrybuty i pochodne | Kod obecny: edition.mjs, edition-check.mjs | Wszystkie źródła bonusów, kumulacja, rounding, wymagania, interpretacje | P0 |
| MIG-03 | Rasy i kreator | Kod obecny: creation-data.mjs, creator.mjs, edition-check.mjs | Rasy, wybory gracza, rozwój, istniejące postacie; odrębnie szkice księgi 2 | P0 |
| MIG-04 | Rads, Taint, ghule | Do audytu; system posiada mechanikę | Progi, odporności, skutki, warianty, dane i zdarzenia | P0 |
| MIG-05 | Pink Cloud | Kod obecny: pink.mjs, pink-data.mjs, bramki Almanachu | Oddziel podstawę od rozszerzeń, sprawdź różnice obu edycji i istniejące strefy | P0 |
| MIG-06 | Języki postaci | Kod obecny częściowo: creation-data.mjs; README wskazuje księgę 2 | Pochodzenie, zakres edycji, wybór, zapis, cechy/perki i karta; nie mylić z lokalizacją UI | P0 |
| MIG-07 | Walka i ruch | Kod obecny; narzędzia movement-check i natural-weapons-check | Rany, DT, osłona, inicjatywa, S.A.T.S., akcje, ruch, adapter Threshold | P0 |
| MIG-08 | Katalog, magia, chemia, crafting | Kod obecny: data/, edition.mjs, edition-check.mjs | Zmiany wpisów, przeliczenia, przepisy, opisy, dane istniejących Item | P1 |
| MIG-09 | Pozostałe obszary Core I / II | Do audytu | Systematyczny indeks rozdziałów i różnic; bez domyślnych założeń | P0 |
| MIG-10 | Almanach | Kod obecny: almanac.mjs | Klasyfikacja wszystkich dodatków i ustawień, zachowanie gdy waRules/waLooks=false | P0 |
| MIG-11 | Migracja dokumentów | Do audytu | Schema, trwałe identyfikatory, flagi, kopia, idempotencja, rollback, oba Foundry | P1 |
| MIG-12 | FoE-Hub / zewnętrzni konsumenci | Kod obecny w odrębnym module | Migawki, pola pochodne, powiadomienia, dostęp, brak zmian przy re-synchronizacji | P1 |
| MIG-13 | Adaptery środowiska | Kod obecny: cover.mjs, doors.mjs, weather-wf.mjs | Wersje API i zachowanie bez modułów; zgodność z oficjalnymi zasadami | P1 |

### MIG-01 i MIG-10 · 2026-12-29

Wybór edycji trafia do `module/editions/world.mjs`, poprzednie eksporty zostają dostępne. W protokole MG oddzielnie zapisuje wygląd i zasady. Rozruch respektuje blokadę, zapisany profil i dokumenty świata. Nieznany profil uruchamia obliczenia Legacy z ostrzeżeniem dla MG, bez nadpisania zapisu. Brak dokumentów, historii i zapisanej edycji nadal oznacza nowy świat. Kopia istniejącego, zupełnie pustego świata bez śladów konfiguracji pozostaje nierozróżnialna od nowej instalacji.

Test `node tools/protocol-check.mjs` obejmuje hook ready, akcje formularza, stan po ponownym otwarciu, role, zmianę i powrót, nieaktualny formularz oraz osiem konfiguracji na atrapach. Nie zmieniono schematów ani danych Actor i Item. Do sprawdzenia na kopii świata pozostaje synchronizacja przeładowania klientów V13/V14 i Forge przy dwóch MG.

### MIG-10 · 2026-12-29

[Rejestr opcji i funkcji](almanac-boundary.md) obejmuje 13 ustawień wyglądu i 12 zasad. Usunięto podmianę get() Foundry. Test rozruchu obejmuje macierz przełączników, katalog obu profili, terminal, role i zachowanie ustawień. Wydzielenie pakietu oraz test na kopii świata pozostają otwarte.

### MIG-04 i MIG-05 · 2026-12-29

Test rozruchu obejmuje progi promieniowania, odporność, zapis dawki, Taint, strefy sceny i regionu oraz zapisany efekt wycia PipBucka w ośmiu konfiguracjach. Wyłączenie chmury, wycia lub zasad domowych usuwa karę z obliczeń i zakłócenia obrazu bez migracji Item. Przy włączonej opcji kolejna pełna runda usuwa wycie po zdjęciu PipBucka lub spadku gęstości. Ponowny zapis tej samej gęstości z istniejącym znacznikiem czasu nie rozpoczyna odliczania od nowa.

To regresje kodu w Node na danych syntetycznych. Pozostają do sprawdzenia różnice reguł obu edycji, warianty ghuli, przejścia między scenami oraz synchronizacja czasu i kart wielu klientów w V13/V14 i Forge.

## Procedura audytu dla każdej pozycji
W uprawnionym prywatnym rejestrze zapisz: ID, edycję, książkę, rozdział, stronę druku/PDF, zakres zmiany 1.22 → 1.23, status kompletności, interpretacje do decyzji i zgodę na publikację. W publicznym rejestrze pozostaw jedynie bezpieczny opis zadania, ścieżki kodu, status i wyniki testów. Nie kopiuj treści niewydanych źródeł.

Porównaj kod, dane, formularze i kalkulacje, nie tylko README. Jeśli źródło nie rozstrzyga zachowania, nie dopisuj wzoru ani nie oznaczaj zgodności. Jeśli obecny kod wypełnia lukę, zaplanuj świadome przeniesienie do Almanachu po zatwierdzeniu właściciela.

## Kryteria zakończenia
- Dla każdej implementowanej reguły ustalono pochodzenie i kompletność, a niejasności rozstrzygnięto lub oznaczono jako brak.
- 1.23 działa bez Almanachu; Legacy zachowuje zachowanie; Almanach nie nadpisuje oficjalnej zasady przypadkiem.
- Testy jednostkowe i regresyjne oraz próba na kopii świata (V13/V14) obejmują zmianę, istniejące postacie i oba protokoły.
- Zmiana migawek lub pól używanych przez FoE-Hub ma test kontraktowy; nie generuje fałszywych powiadomień.
- PR dokumentuje wykonane i niewykonane testy oraz ograniczenia. Brak testów runtime oznacza brak pełnego potwierdzenia.

Pierwsza iteracja: MIG-01/02 jako punkt odniesienia, następnie MIG-04/05/06 i indeks Core I/II. Nie podejmować masowej migracji danych przed MIG-11/12.
