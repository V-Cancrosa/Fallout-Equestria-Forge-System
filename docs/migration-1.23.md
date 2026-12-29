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

### MIG-11 · próba migracji na syntetycznych dokumentach, 2026-12-29

`module/migrations/legacy-items.mjs` porządkuje pięć istniejących kroków startowych. Nie dodaje migracji ani nie zeruje żadnej flagi. Dane w światach z wykonanymi krokami pozostają bez ponownego przetwarzania. Wymagany jest aktywny MG. Gdy nastąpi błąd, zmieni się MG lub w odpowiedzi zabraknie któregoś zapisywanego dokumentu, nieukończony krok pozostaje do następnego startu.

| Flaga świata | Co obejmuje test |
|---|---|
| specialsMigrated | Brakujące efekty broni katalogowej w świecie i u aktorów, bez pustych zapisów |
| shockMigrated | Shock oraz brak dezintegracji, również u niezależnego tokena |
| listIconsMigrated | Obrazki z list, zachowanie własnych ikon oraz tekstur tokenów |
| armorFireMigrated | Ochrona przed ogniem bez duplikacji efektów i korekta obrażeń wyłącznie przy fladze katalogowej IC-5 |
| naturalWeaponsMigrated | Uzupełnienie braków u postaci i NPC, zachowanie ręcznych oraz wcześniejszych automatycznych wpisów podczas startu |

W jednym kliencie kreator, edycja rasy i migracja czekają na zakończenie poprzedniego zapisu broni tej samej postaci. Zmiana rasy poza migracją usuwa zbędne automatyczne wpisy po dodaniu brakujących. Brak katalogu, niepełny zapis lub utrata roli nie kończą migracji. Już ustawiona flaga nie jest resetowana. Jeśli starsza wersja oznaczyła niepełny krok jako zakończony, sprawdź kartę na kopii świata przed ręczną korektą.

`node tools/migration-check.mjs` sprawdza osiem konfiguracji, role, zmianę MG, ponowny start z flagami i bez nich, równoczesne wywołania, ręczne dodanie broni w trakcie odczytu i wznowienie po błędzie zapisu. Sprawdzono ID, własne efekty i flagi. Poprawka nie odtwarza wcześniej zmienionych danych. Broń bez potwierdzonego pochodzenia katalogowego pozostaje do ręcznej oceny.

#### Próba na kopii świata i wycofanie

1. Przy wyłączonym świecie zabezpiecz pełną kopię danych i zapisz wersje systemu oraz modułów. Sprawdź możliwość odtworzenia. Odłącz zewnętrzne integracje wysyłające dane.
2. Na osobnej kopii V13 i V14 porównaj identyfikatory, flagi, obrażenia, efekty, ikony, niezależne tokeny i pięć znaczników przed i po starcie. Powtórz z drugim MG i graczem. Drugi start nie powinien powtarzać zapisów.
3. Po rozbieżności zatrzymaj kopię i przywróć razem dane świata oraz odpowiadające im wersje pakietów. Samo cofnięcie kodu ani reset flag nie odtwarza wcześniejszych dokumentów. Zachowaj oryginał do porównania.

Testy V13, V14 i Forge na kopii pozostają otwarte. Nie wykonywano operacji na świecie produkcyjnym.

## Kryteria zakończenia
- Dla każdej implementowanej reguły ustalono pochodzenie i kompletność, a niejasności rozstrzygnięto lub oznaczono jako brak.
- 1.23 działa bez Almanachu; Legacy zachowuje zachowanie; Almanach nie nadpisuje oficjalnej zasady przypadkiem.
- Testy jednostkowe i regresyjne oraz próba na kopii świata (V13/V14) obejmują zmianę, istniejące postacie i oba protokoły.
- Zmiana migawek lub pól używanych przez FoE-Hub ma test kontraktowy; nie generuje fałszywych powiadomień.
- PR dokumentuje wykonane i niewykonane testy oraz ograniczenia. Brak testów runtime oznacza brak pełnego potwierdzenia.

Pierwsza iteracja: MIG-01/02 jako punkt odniesienia, następnie MIG-04/05/06 i indeks Core I/II. Nie podejmować masowej migracji danych przed MIG-11/12.
