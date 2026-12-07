# Wasteland Guide — projekt (jeszcze nie wdrożony)

Księga „The Wasteland Survival Guide” Ditzy Doo dla **graczy**: każdy stwór ma stronę, a każda postać widzi z niej
tyle, ile „pamięta”. Pełne statystyki zostają na karcie Stwora (narzędzie MG).

## Ustalone z MG (Vince)

- **Strona pojawia się dopiero, gdy postać zobaczy stwora** (token stwora w polu widzenia jej tokenu) — jako „?”
  z sylwetką, bez nazwy. Księga nie pokazuje listy wszystkich stworów (gracz nie policzy, ile ich jest).
  MG może dodać wpis ręcznie (stwór opisany słowami, a nie na mapie).
- **Rzut tylko za zgodą MG**: na stronie „?” przycisk „Czy coś o tym wiem?” → prośba do MG → MG wybiera:
  „Rzuć” (umiejętność i MFD — gracz dostaje jeden rzut), „Odsłoń” (porcja bez rzutu) albo „Nic”.
- **Porcje wiedzy** (pięć): wygląd i gdzie żyje → zachowanie → słabe punkty → w walce → rada Ditzy.
  Sukces = 1 porcja (i nazwa), każdy stopień MFD ponad próg = kolejna porcja. MG może odsłaniać i cofać porcje
  każdej postaci osobno. Wiedza należy do postaci (gracz może ją opowiedzieć drużynie).
- **Ponowny rzut po porażce** — możliwy; szczegóły do ustalenia.
- **Umiejętność testu** (propozycja): Survival — zwierzęta i mutanty, Science — roboty i maszyny, Magic — istoty magiczne.
- **Osobne rady Ditzy** dla podobnych stworów (np. robotnica i żołnierz mrówek) — zrobione w `module/creature-data.mjs`.
- **Wspólna wiedza w rodzinach stworów**: udany rzut na jednego członka rodziny (np. mrówki: robotnica, żołnierz,
  ogniste) odsłania też pierwszą porcję (wygląd i gdzie żyje) pozostałych — o ile postać je widziała.

## Makiety

Radroach, Giant Ant Worker, Giant Ant Soldier i Bloatsprite — po pięć stanów strony (nie pytał, porażka, ledwo,
dobry rzut, krytyk/odsłonięte). Treść porcji pisana własnymi słowami na podstawie opisów z podręcznika 1.22.

## Do ustalenia

- czy statystyki (DT, ataki z liczbami) mają być osobną, ostatnią porcją dla graczy,
- kiedy dokładnie wolno rzucić ponownie,
- gdzie trzymać treść porcji (dane przy bestiariuszu, `data/guide.json`) i jak ją tłumaczyć.
