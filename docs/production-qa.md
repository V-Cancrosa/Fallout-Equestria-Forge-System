# Kontrola zmian przed wydaniem

Punkt odniesienia z 29 grudnia 2026 to [main 99c1a1f](https://github.com/V-Cancrosa/Fallout-Equestria-Forge-System/tree/99c1a1f), pakiet 1.17.1. Profile 1.22 oraz 1.23 mają oddzielne wyniki. Poniższe czynności służą do wykrywania regresji i braków w paczce. Ocena reguł wymaga porównania z właściwym źródłem.

## Testy powtarzalne

W czystej kopii gałęzi z Node 22 wykonaj poniższe polecenia. Instalacja pobiera wyłącznie narzędzia deweloperskie. Testy podstawowe nie wymagają sekretów, świata ani połączeń z usługami kampanii.

```sh
npm ci --no-audit --no-fund --ignore-scripts
npm test
npm run check:icons
npm run build:rules
```

Każdy skrypt z końcówką `-check.mjs` w katalogu `tools/` działa w osobnym procesie. Błąd dowolnego skryptu oznacza niepowodzenie całego zestawu. Dodatkowe sprawdzenie zasięgu funkcji tłumaczeń działa, jeśli w środowisku jest zainstalowany ESLint. Komunikat o pominięciu tego kroku oznacza węższy zakres testu.

Po rozpakowaniu próbnego archiwum uruchom `node tools/package-check.mjs /ścieżka/do/katalogu`. Wskaż katalog zawierający bezpośrednio system.json. Test sprawdza główne katalogi, plik zasad, JSON, ścieżki z manifestu, lokalne zasoby CSS, importy ES z dosłowną ścieżką i obecne wzorce szablonów kart. Importy wyliczane oraz pliki poza grafem wymagają przeglądu przed usuwaniem. Osobno sprawdź adres pliku ZIP w manifeście przygotowanym przez proces wydania. W main pole download wskazuje historyczną wersję, a proces wydania podstawia bieżący tag.

## Przegląd kodu i zasobów

W punkcie odniesienia oba wejścia manifestu prowadzą do 144 modułów, w tym słownika PL. Sprawdzono 656 odwołań importu, 14 szablonów i 15 plików JSON po zbudowaniu zasad. W ośmiu katalogach źródłowych paczki (module, templates, styles, lang, fonts, icons, data, assets) porównano 2218 plików według SHA-256. Nie wykryto identycznej zawartości. Różne pliki mogą nadal pełnić tę samą funkcję.

W historii 407 commitów main znaleziono 20 innych gałęzi, których końce należą do tej historii, oraz 31 poza nią, po pominięciu gałęzi tej serii audytowej. To klasyfikacja na podstawie przodków w Git. Squash lub przeniesienie zmian może pozostawić niezależny koniec. Przed porządkowaniem sprawdź otwarte PR, opiekuna, różnicę zawartości i powiązania z automatyzacją. Nie usunięto żadnej gałęzi.

W repozytorium znajdują się trzy pliki OFL w fonts/, opis fontów Equestria oraz informacje o ikonach statusów w README i SVG. W katalogu głównym brak pliku LICENSE. Do potwierdzenia pozostają pochodzenie i zgody na dystrybucję pozostałych zasobów, danych oraz tekstów. Nie wolno wywodzić tych zgód z samego dostępu do plików.

## MIG-09 · zakres dalszego porównania

To indeks miejsc w kodzie. Przypisanie do Core I lub II, rozdziałów i stron wymaga oddzielnej weryfikacji w prywatnym rejestrze. Stan wyjściowy każdej pozycji pozostaje „do audytu”. Siedem wpisów MISSING w creation-data.mjs jest do sprawdzenia z autorami. Nie uzupełniać ich mechaniką innej edycji.

| Obszar | Punkty wejścia w module/ | Próba na kopii świata |
|---|---|---|
| Atrybuty, rzuty i rozwój | data, effects, edition, rolls, perks | Zmiana efektu, wymagania perka, awans i cofnięcie, ponowne otwarcie |
| Rasy, języki i postacie niezależne | creation-data, creator-logic, grant-feature, creature, bestiary | Stara karta, nowa karta, cecha MG, ręczne dane oraz brakujący opis |
| Obrażenia i walka | attack, combat, movement, cover, healing, natural-weapons | Trafienie, pancerz, rany, leczenie, ruch i zakończenie tury |
| Przetrwanie i czas | survival, body, taint, pink, mind, hazards, timeskip, travel | Krótkie kroki i skok czasu, odporność, wyjście ze strefy, zmiana sceny |
| Katalog i gospodarka | catalog, craft, trade, loot, chems, cyber | Stary Item, nowy zakup, przekazanie, przepis i zużycie zasobów |
| Magia i zdolności | magic, flight, tk, strain, zebra | Wymagania, koszt, przerwanie akcji, skutek i cofnięcie |
| Wyposażenie i otoczenie | terminal, doors, weather, vehicle, integrations | Przełączniki Almanachu osobno, brak dodatku, dwóch klientów, zmiana MG |

## Próby wymagające Foundry

Pracuj na odtwarzalnej kopii, z wyłączonymi połączeniami produkcyjnymi. Zapisz wersje Foundry i dodatków, identyfikator testowanego commitu, profil, stan obu przełączników, rolę, oczekiwany wynik i zaobserwowaną różnicę. Użyj danych syntetycznych. Nie dołączaj prywatnych zrzutów świata do PR.

1. W V13, V14 i na Forge otwórz nowy świat i kopię zapisanego świata. Porównaj stan po dwóch startach, zmianie profilu przez MG i powrocie. Odtwórz kopię po przerwanym zapisie. Skontroluj ID dokumentów i osadzonych przedmiotów.
2. Dla każdej edycji sprawdź cztery kombinacje wyglądu i zasad. Zweryfikuj EN i PL, obsługę klawiaturą, widoczność fokusu, powiększenie, wąską kartę, kontrast i wyłączenie efektów.
3. Przy dwóch MG i graczu sprawdź zmianę aktywnego MG, zapis pojedynczej akcji, widoczność danych i ponowne połączenie. Weather Forging testuj na V14. Powtórz bez opcjonalnych modułów.
4. Na testowym odbiorcy Hub porównaj powtórną migawkę, ranę i leczenie, niedostępność odbiorcy i odzyskanie połączenia. Skontroluj dostęp do notatek i brak nadmiarowych powiadomień. Nie uruchamiaj wysyłki do kampanii.
5. Porównaj czas startu, otwarcia karty, liczby odświeżeń i zapisów po skoku czasu z tym samym światem na wersji bazowej. Zapisz rozmiar sceny i liczbę tokenów. Oddziel pierwszy start od kolejnych prób.

Zaliczenie testów offline nie zamyka powyższych punktów ani weryfikacji źródeł.
