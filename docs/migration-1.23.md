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

### MIG-04 i MIG-08 · 2026-12-30

W toku. Przy opóźnionym zapisie dwa kroki zegara potrafiły przywrócić wygasłe środki i zgubić część regeneracji. Także zapis dziennika promieniowania mógł pominąć następny krok postaci. Zdarzenia w danym podsystemie są teraz obsługiwane kolejno. Okno decyzji o przeskoku nie zatrzymuje zegara. Formuły i format zapisów pozostają bez zmian.

`node tools/time-check.mjs` kontroluje kolejność zapisów w 1.22 i 1.23 z Almanachem i bez niego. Sprawdza też zmianę MG, błędy zapisu, ponowne otwarcie karty i podwójne kliknięcie. Kolejki są lokalne. Na kopii świata pozostaje sprawdzić dwa klienty MG, zerwanie połączenia podczas zapisu i logi czatu w V13, V14 i Forge.

### MIG-04 · warunki przy przeskoku, 2026-12-30

W toku. Zwykły upływ czasu i decyzja o przeskoku korzystają z tej samej funkcji obliczania dawki. Karta MG zachowuje odporność postaci i skażenie wody obok zapisanego wcześniej natężenia. Po zmianie sceny i wyposażenia działa na tych danych. W starszych kartach okno informuje MG o uzupełnieniu brakujących pól z bieżącej postaci i sceny. Otwarcie nie zmienia wiadomości. Ułamki radów są nadal lokalne dla sesji MG.

`node tools/skip-check.mjs` sprawdza zgodność dawki, przejście między scenami, dwa tokeny, region, wodę, wyżywienie w osadzie, wcześniejsze wiadomości oraz odrzucony zapis. Testy na syntetycznych dokumentach w obu edycjach nie rozstrzygają zgodności reguł ze źródłami ani przekazania sesji MG.

### MIG-08 · zapasy przy odroczonym przeskoku, 2026-12-30

W toku. Przed rozliczeniem MG widzi aktualny dobór zapasów oraz ich promieniowanie i skażenie. Zmiana wybranych porcji między otwarciem a zatwierdzeniem pozostawia decyzję otwartą. Test `tools/skip-check.mjs` obejmuje zmianę racji i zawartości pojemnika, podmianę u drugiej postaci przed zapisem oraz pominięcie zapasów. Nie są to blokady dokumentów na serwerze.

### MIG-04 i MIG-08 · przerwane rozliczenie, 2026-12-30

W toku. Przed zastosowaniem skutków zużycia zapasów system sprawdza ilość po zapisie. W razie brakującej postaci lub błędu podczas wykonania karta MG wskazuje niepełne rozliczenie i osoby do sprawdzenia. Dotyczy też automatycznej obsługi osady. Nowy stan wiadomości `incomplete` i dotychczasowy `busy` nie są ponawiane automatycznie. Jeśli zapis został przerwany, MG powinien sprawdzić ekwipunek, rany, dawki i historię danej postaci przed ręczną korektą. Nie ma gwarancji wycofania już zapisanych zmian.

`node tools/skip-check.mjs` symuluje błędy zapisu racji, wody, promieniowania i karty decyzji, utratę uprawnień, brak aktora oraz drugą postać z prawidłowo rozliczonym posiłkiem.

### MIG-08 · widok decyzji o zapasach, 2026-12-30

Wąskie okno pokazuje postacie jedna pod drugą, a szerokie zachowuje tabelę. Pola mają nazwy z imionami postaci w PL i EN. `tools/skip-check.mjs` sprawdza oznaczenia kolumn, znak cudzysłowu w nazwie i lokalizację pól. W próbie interfejsu użyj dwóch postaci, w tym jednej z długą nazwą, oraz napromieniowanych zapasów. Ustaw wyżywienie w osadzie dla obu, potem klawiaturą pomiń drugą. Wartości obu postaci muszą pozostać niezależne. Sprawdź widoczność decyzji przy zwężaniu okna i zmianie skali interfejsu.

### MIG-12 · 2026-12-29

Dodano odczyt przez `game.foe.api.v1`. Test `node tools/hub-check.mjs` sprawdza eksporty i osiem kombinacji edycji oraz ustawień. Wariant `node tools/hub-check.mjs ../FoE-Hub` wykonuje też funkcję snapshot z lokalnej kopii modułu. Sprawdzono offline z FoE-Hub 1.0.1 (`acc1e2b`), w tym powtórzenie migawki z pominięciem czasu, ranę i leczenie. Bez nowych pól, zmian ID i migracji dokumentów. Test na kopii świata oraz zachowanie portalu i powiadomień pozostają otwarte.
