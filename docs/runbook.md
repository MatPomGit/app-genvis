# Runbook

**Status: PROTOTYPE / 0.5.0 DEPLOYED.** Lokalny prototyp bez kamery: `python -m http.server 8000 --bind 127.0.0.1 --directory src/web`, następnie http://127.0.0.1:8000. Zakończenie: Ctrl+C. Bez npm i instalacji pakietów wykonawczych. `node --test tests/web/particles.test.mjs` uruchamia testy rdzenia.

Kamera: `python scripts/prepare_genvis.py` przygotowuje testowy build w build/genvis (wymaga npm i dostępu do sieci); następnie `python -m http.server 8000 --bind 127.0.0.1 --directory build/genvis`. Jeśli katalog istnieje, przenieś poprzedni build przed ponowieniem. Raport asset-report.json zawiera obliczone hashe; build odrzuca brak pinu lub niezgodność pakietu/modelu. Raport nie jest zatwierdzeniem dystrybucji. Pauza, ukrycie karty lub zamknięcie strony zatrzymują kamerę; pierwsza próba uruchomienia jest automatyczna, wymaga zgody przeglądarki. Po przygotowaniu modelu wykonaj `python scripts/prepare_genvis_pages.py`. Kandydat build/genvis-pages jest odrębnym, lokalnym artefaktem. `GENVIS_REAL_ASSETS=1 python -m unittest discover -s tests -p test_web_assets.py -v` uruchamia smoke trzech modeli na syntetycznym Canvas z tego artefaktu. Lokalna aplikacja na localhost; publiczna wersja na HTTPS. Brak procesu backendowego i bazy. Użytkownik końcowy otwiera zatwierdzony adres w przeglądarce.

Domyślny tryb Przyciąganie reaguje wyłącznie na centra dłoni, jak na kursor. Opcjonalny tryb Auto zmienia jeden z ośmiu efektów co 20 s symulacji, z przejściem 1,2 s. Ręczne nadpisanie i powrót do Auto: rozwiń Ustawienia zaawansowane. Zamknięty panel usuwa kontrolki z układu i nawigacji klawiaturą. Pauza zatrzymuje cykl, reset zeruje czas symulacji. 

Diagnostyka: brak kamery lub odmowa zgody -> tryb kursora; błąd jednego modelu -> pozostałe dostępne źródła; błąd wszystkich modeli/WASM -> czytelny status i tryb kursora; niski FPS -> zmniejszenie liczby cząsteczek. Stop kamery ma zatrzymać wszystkie tracks. Sprawdzać logi bez danych wizyjnych. Zapis wyniku testu wraz z SHA, przeglądarką, OS i parametrami kamery.

Publikacja po osobnej zgodzie zgodnie z [polityką Pages](pages.md). Kandydat aplikacji ma odrębną allowlistę i walidator; procedura [GenVis Pages](genvis-pages.md) określa pozostające bramki. Szablonowa witryna MkDocs i jej kontrole są zachowane. Rollback: przywrócenie poprzedniego zatwierdzonego artefaktu. Zobacz [testy](testing.md) i [wydania](releases.md).

Stabilizacja E4: wielokrotne anulowanie kamery nie uruchamia równoległych inicjalizacji. Status modalności rozróżnia wykrycie, krótką przerwę, oczekiwanie i niedostępność. Suwak cząsteczek określa maksymalną liczbę; regulator jakości może ją obniżyć. Przy wielu osobach animacja reaguje na scenę, bez rozróżniania osób. Przed odbiorem wykonać dodatnią inferencję, zweryfikować nowy test strumienia przeglądarkowego i zdarzenia GUI, profil FPS/latencji, test kamery fizycznej oraz audyt praw i egress.

E6.0: uruchom test realnych zasobów jak wyżej; w logu GENVIS_SYNTHETIC_METRICS odczytaj liczbę próbek, średni i p95 odstęp rAF i FPS rAF. To obciążenie syntetyczne, nie latencja ruch–obraz. Opcjonalne dodatnie kontrole: ustaw GENVIS_POSITIVE_FIXTURES na katalog lokalnych zatwierdzonych obrazów hand.jpg, face.jpg, pose.jpg, następnie wykonaj test realnych zasobów. Bez zgody i udokumentowanych praw nie używaj zdjęć. Dla fizycznej kamery wykonaj 30 s rozgrzewki, 60 s sesji dla każdego efektu i 10 cykli start/stop; zapisz SHA, OS, przeglądarkę, CPU/GPU, rozdzielczość i FPS kamery, średnią/p95 czasu klatki, obserwowane błędy i stan tracks. Latencję ruch–obraz mierz niezależnym zsynchronizowanym nagraniem stanowiska, bez utrwalania obrazu uczestników w repo. Cel 60 FPS i 80 ms to kryterium do sprawdzenia, nie wynik.

Diagnostyka testu E6: ramka aplikacji wymaga `frame-src 'self'` wyłącznie w tymczasowym smoke.html. CSP produkcyjnego index.html pozostaje restrykcyjna; brak dostępu do DOM ramki jest błędem harnessu, a nie podstawą do osłabienia CSP aplikacji.

E4 Pages: operator sprawdza csp_details w logu CI; nie rozluźnia CSP w celu usunięcia komunikatów. Workflow genvis-pages.yml uruchamia się ręcznie z main bez wpisywania SHA. GitHub przypina rewizję automatycznie; wymagana pozostaje jedna flaga dystrybucji i istniejące reguły środowiska github-pages. Szczegóły w docs/genvis-pages.md. Zgoda właściciela już obowiązuje. Minimalne bramki i zakres prototypu określa docs/genvis-pages.md; pomiary badawcze nie blokują podglądu.

Audyt telemetrii: GENVIS_REAL_ASSETS=1 GENVIS_LONG_PRIVACY=1 python -m unittest discover -s tests -p test_web_assets.py -v po zbudowaniu lokalnego kandydata. Odczytaj telemetry_fetch_guard, telemetry_csp_violations i sustained_privacy z GENVIS_SYNTHETIC_METRICS. Zmiana endpointu lub kanału SDK wymaga ponownego audytu, bez osłabienia CSP.

Uruchomienie gotowego frontendu lokalnie: ./run.sh; pierwsze pobranie modeli jest przypięte i weryfikowane, kolejne uruchomienia korzystają z cache według zawartości. Opcjonalnie --cursor-only, --no-browser, --port. Serwer nasłuchuje wyłącznie na 127.0.0.1. Jeśli cache jest uszkodzony, przenieś wskazany katalog build/local przed ponowieniem. Ctrl+C kończy serwer. To alternatywa lokalna przed autoryzowanym Pages, nie publiczny deployment.

Diagnostyka: włącz kamerę, sprawdź brak konturów i reakcję wyłącznie na dłonie. Przycisk Śledzenie włącza lub wyłącza opcjonalne kontury i status detekcji. Przy aktywnej kamerze bez detekcji grafika przechodzi w neutralną animację. Sprawdź każdy model, ruch ręki i znikanie markerów po wyjściu z kadru; raportuj rzeczywisty wynik.

Przy klatkowaniu porównaj FPS i liczbę cząsteczek w nagłówku w trybie kamery oraz kursora. Kadencja inferencji i skala Canvas adaptują obciążenie; widoczna diagnostyka pozostaje domyślnie aktywna. Inferencja jest preferencyjnie izolowana w workerze; CPU fallback na wątku UI odróżniono od CPU worker. Odczytaj worker_inference i automatic_camera z raportu CI; GPU fizyczny i pełny egress wymagają osobnego audytu.

Po E7: sprawdź worker_csp w CI, worker_positive wyłącznie dla zatwierdzonych fixture. Awaria GPU powoduje pojedynczą próbę CPU; trzy kolejne błędy capture kończą sesję. Brak automatycznego ponowienia kamery. Dane syntetyczne z PR #7: CI 48423442457, 60 FPS; wynik nowego HEAD wymaga powtórzenia.

Kontrola zdrowia workera jest wykonywana przy każdej aktywnej klatce renderowania, także bez nowych klatek wideo. Awaria lub timeout kończy sesję i zwalnia zasoby; ponowienie wymaga działania użytkownika. Regresje Node oraz nowy exact-HEAD CI są wymagane.

0.3.0: Gravity przyciąga lokalnie i opada; Light Painting rysuje długie smugi, pinch zwiększa siłę przy palcu wskazującym; Particle Hands skupia cząsteczki przy próbkach dłoni. Przy braku dłoni działają inne dostępne obserwacje. Sprawdź każdy efekt w panelu zaawansowanym, płynność przejść, utratę i powrót dłoni oraz reset.

Po E7: przy zmianie efektu silnik miesza siły z aktualnych źródeł każdego pola; utrata detekcji uruchamia fallback. Pinch po przerwie dłuższej od TTL rozpoczyna świeżą detekcję.

0.5.0: wybierz Network w zaawansowanym panelu, sprawdź połączenia i ruch; Balanced przywraca domyślną konfigurację Auto. Ręczne suwaki oznaczają Custom. Nagłówek podaje procent skali bufora. Benchmark: node --test tests/web/particles.test.mjs, rekord GENVIS_CORE_BENCHMARK zawiera mean/median/p95 w ms, 180 klatek rozgrzewki, 60 par bloków po 4 klatki, osiem efektów dla 200/850/1400/5000 cząsteczek, 14/18 źródeł. CI wypisuje JSON. To koszt rdzenia i generacji grafu, nie FPS renderera ani latencja kamery.

Naprawa publikacji 2026-12-10: po udokumentowanym audycie obecnych pinów jedyna flaga distribution_approved ma wartość true. Run workflow z main pozostaje bez parametrów. Przy zmianie pinów ponów ocenę; nie edytuj hashy ani CSP w celu obejścia błędu.

0.5.1: przesuń dłoń z lewej na prawą stronę, a następnie wyjdź z kadru. Skupiska podążają za obserwacjami, po wygaśnięciu przechodzą do spokojnej grafiki. Nagłówek podaje efekt i tryb. Przy wyłączonej kamerze sprawdź to samo kursorem. Zrzut z 0.5.0 dokumentuje 38 FPS CPU; fizyczna walidacja poprawki pozostaje otwarta.

0.5.3: benchmark porównuje baseline_mean_ms z mean_ms i baseline_median_ms z median_ms; raportuje speedup i median_speedup. P95 dotyczy średnich blokowych, a nie pojedynczych klatek. Zachowuje się widoczność grafiki w trybie spoczynku; kontury nadal wygasają z TTL.

0.6.0: sprawdź wersję i backend. Wskaźnik FPS pokazuje koszt modelu/wyniku, podpowiedź koszt CPU renderu i cząsteczek. Porównaj 60 s z kamerą i bez. Cele: 60 FPS, min. 30 FPS, 1400 cząsteczek, reakcja do 100 ms.
