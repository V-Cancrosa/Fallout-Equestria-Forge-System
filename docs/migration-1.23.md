# Migracja mechaniki FE 1.22 → 1.23

Rejestr startowy, 2026-12-22. Priorytety są propozycją kolejności prac. Nie jest to porównanie całych podręczników ani lista zmian już zatwierdzonych. Wersja zasad nie jest wersją pakietu Foundry.

## Statusy
- **Kod obecny**: znaleziono implementację, nie potwierdzono zgodności ze źródłem.
- **Do audytu**: brak dostatecznej weryfikacji kodu lub źródła.
- **BRAK/MISSING**: potwierdzony brak kompletnej reguły w materiale źródłowym; nie dopisywać.
- **Zweryfikowane**: kompletne źródło, zgodny kod, adekwatne wykonane testy; zapisać dowody. Żaden wpis startowy nie otrzymuje tego statusu.
- **Almanach**: autorskie rozszerzenie/House Rule; nie jest dowodem oficjalnej reguły.

### MIG-03, MIG-04, MIG-05 i MIG-08 · 2026-12-30

Odczyt zapisanych cech obejmuje także książki, terminale, otoczenie, magię, implanty i skutki zagrożeń. Wariant regeneracji Channeler jest odczytywany z wyboru MG albo z odpowiadającego mu zapisu kreatora. Jeżeli nie ma takiej informacji, system nadal czyta opis wariantu. Nie zmieniono wartości reguł ani zapisanych dokumentów.

`node tools/feature-uses-check.mjs` porównuje funkcje przed zmianą nazw i po niej, sprawdza warianty Channeler, wyłączenie efektu i starsze wpisy. Testy pracy na scenie, nadania przez MG i synchronizacji klientów pozostają otwarte.

### MIG-02, MIG-03, MIG-04 i MIG-07 · 2026-12-30

Obliczenia na karcie, wymagania przy awansie, szkolenie z pancerza, lot i rozpoznawanie ghuli korzystają z zapisanych identyfikatorów cech i perków. Etykieta gracza pozostaje na karcie. Wpisy bez rozpoznawalnego identyfikatora nadal wymagają czytelnej nazwy. Zestaw kluczy atrybutów, umiejętności i lokacji został oddzielony od modelu Foundry. Stare importy są dostępne.

`node tools/feature-check.mjs` porównuje przed zmianą nazwy i po niej karty postaci oraz NPC, także z cechami przyznanymi przez MG. Bez migracji. Próba na kopii świata i zgodność reguł ze źródłami pozostają otwarte.

### MIG-03 i MIG-06 · 2026-12-29

`node tools/creator-check.mjs` sprawdza istniejące nazwy ras, ograniczenia katalogu MG, języki, zapis i ponowne otwarcie kreatora w obu językach interfejsu i ośmiu konfiguracjach. Zachowano klucze ras i wyborów. Kreator pomija domyślną listę języków na cesze rasy przy barierze językowej, także nadanej przez MG. Każde pole wyboru liczy się raz. Brak automatycznej zmiany zapisanych kart.

Nadal do rozstrzygnięcia ze źródłem są liczba wyborów Linguist przy pierwszym zakupie przez różne rasy, łączenie cech, słyszalność i zakres edycji. Nie zmieniono kosztów ani wymaganej liczby wyborów. Otwarty pozostaje test z nadaniem przez MG na kopii świata.

## Backlog
| ID | Obszar | Stan wyjściowy | Co sprawdzić | Priorytet |
|---|---|---|---|---|
| MIG-01 | Profile edycji | Kod obecny: edition.mjs, protocol.mjs, almanac.mjs | Wybór świata, przeliczenie, fallback, brak cichej zmiany edycji | P0 |
| MIG-02 | Tymczasowe atrybuty i pochodne | Kod obecny: edition.mjs, edition-check.mjs | Wszystkie źródła bonusów, kumulacja, rounding, wymagania, interpretacje | P0 |
| MIG-03 | Rasy i kreator | Kod obecny: creation-data.mjs, creator.mjs, edition-check.mjs | Rasy, wybory gracza, rozwój, istniejące postacie; odrębnie szkice księgi 2 | P0 |
| MIG-04 | Rads, Taint, ghule | Do audytu; system posiada mechanikę | Progi, odporności, skutki, warianty, dane i zdarzenia | P0 |
| MIG-05 | Pink Cloud | Kod obecny: pink.mjs, pink-data.mjs, bramki Almanachu | Oddziel podstawę od rozszerzeń, sprawdź różnice obu edycji i istniejące strefy | P0 |
| MIG-06 | Języki postaci | Kod obecny częściowo: creation-data.mjs; README wskazuje księgę 2 | Pochodzenie, zakres edycji, wybór, zapis, cechy/perki i karta; nie mylić z lokalizacją UI | P0 |
| MIG-07 | Walka i ruch | Testy combat-check, movement-check i natural-weapons-check. Klucz bat ma wspólne nazwy dla trafień, widzenia, wydruku i ataków. Hub sprawdza skrzydła | Rany i DT w świecie, zmiana rasy, widzenie tokena, osłona, inicjatywa, S.A.T.S., akcje, ruch, adapter Threshold | P0 |
| MIG-08 | Katalog, magia, chemia, crafting | Kod obecny: data/, edition.mjs, edition-check.mjs | Zmiany wpisów, przeliczenia, przepisy, opisy, dane istniejących Item | P1 |
| MIG-09 | Pozostałe obszary Core I / II | Do audytu | Systematyczny indeks rozdziałów i różnic; bez domyślnych założeń | P0 |
| MIG-10 | Almanach | Kod obecny: almanac.mjs | Klasyfikacja wszystkich dodatków i ustawień, zachowanie gdy waRules/waLooks=false | P0 |
| MIG-11 | Migracja dokumentów | Do audytu | Schema, trwałe identyfikatory, flagi, kopia, idempotencja, rollback, oba Foundry | P1 |
| MIG-12 | FoE-Hub / zewnętrzni konsumenci | Kod obecny w odrębnym module | Migawki, pola pochodne, powiadomienia, dostęp, brak zmian przy re-synchronizacji | P1 |
| MIG-13 | Adaptery środowiska | Kod obecny: cover.mjs, doors.mjs, weather-wf.mjs | Wersje API i zachowanie bez modułów; zgodność z oficjalnymi zasadami | P1 |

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

### MIG-12 · 2026-12-29

Dodano odczyt przez `game.foe.api.v1`. Test `node tools/hub-check.mjs` sprawdza eksporty i osiem kombinacji edycji oraz ustawień. Wariant `node tools/hub-check.mjs ../FoE-Hub` wykonuje też funkcję snapshot z lokalnej kopii modułu. Sprawdzono offline z FoE-Hub 1.0.1 (`acc1e2b`), w tym powtórzenie migawki z pominięciem czasu, ranę i leczenie. Bez nowych pól, zmian ID i migracji dokumentów. Test na kopii świata oraz zachowanie portalu i powiadomień pozostają otwarte.
