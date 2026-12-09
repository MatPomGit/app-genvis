# Runbook

**Status: PROTOTYPE / NOT_DEPLOYED.** Lokalny prototyp bez kamery: `python -m http.server 8000 --bind 127.0.0.1 --directory src/web`, następnie http://127.0.0.1:8000. Zakończenie: Ctrl+C. Bez npm i instalacji pakietów wykonawczych. `node --test tests/web/particles.test.mjs` uruchamia testy rdzenia.

Kamera: `python scripts/prepare_genvis.py` przygotowuje testowy build w build/genvis (wymaga npm i dostępu do sieci); następnie `python -m http.server 8000 --bind 127.0.0.1 --directory build/genvis`. Jeśli katalog istnieje, przenieś poprzedni build przed ponowieniem. Raport asset-report.json zawiera obliczone hashe; build odrzuca brak pinu lub niezgodność pakietu/modelu. Raport nie jest zatwierdzeniem dystrybucji. Pauza, ukrycie karty lub zamknięcie strony zatrzymują kamerę; włączenie wymaga jawnego kliknięcia. Po przygotowaniu modelu wykonaj `python scripts/prepare_genvis_pages.py`. Kandydat build/genvis-pages jest odrębnym, lokalnym artefaktem. `GENVIS_REAL_ASSETS=1 python -m unittest discover -s tests -p test_web_assets.py -v` uruchamia smoke trzech modeli na syntetycznym Canvas z tego artefaktu. Lokalna aplikacja na localhost; publiczna wersja na HTTPS. Brak procesu backendowego i bazy. Użytkownik końcowy otwiera zatwierdzony adres w przeglądarce.

Domyślny tryb Auto zmienia efekt co 20 s symulacji. Ręczne nadpisanie i powrót do Auto: rozwiń Ustawienia zaawansowane. Pauza zatrzymuje cykl, reset zeruje czas symulacji. 

Diagnostyka: brak kamery lub odmowa zgody -> tryb kursora; błąd jednego modelu -> pozostałe dostępne źródła; błąd wszystkich modeli/WASM -> czytelny status i tryb kursora; niski FPS -> zmniejszenie liczby cząsteczek. Stop kamery ma zatrzymać wszystkie tracks. Sprawdzać logi bez danych wizyjnych. Zapis wyniku testu wraz z SHA, przeglądarką, OS i parametrami kamery.

Publikacja po osobnej zgodzie zgodnie z [polityką Pages](pages.md). Kandydat aplikacji ma odrębną allowlistę i walidator; procedura [GenVis Pages](genvis-pages.md) określa pozostające bramki. Szablonowa witryna MkDocs i jej kontrole są zachowane. Rollback: przywrócenie poprzedniego zatwierdzonego artefaktu. Zobacz [testy](testing.md) i [wydania](releases.md).
