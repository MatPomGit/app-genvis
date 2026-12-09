# Testy i dowody

**Walidacja szkieletu:** zainstaluj zależności w izolowanym środowisku i uruchom:

```bash
python -m pip install -r requirements-ci.txt
python scripts/validate_repository.py --phase scaffold
python scripts/validate_documentation.py
python -m pip check
python -m unittest discover -s tests -v
python src/desktop/example_cli.py --output outputs/example.synthetic.json
```

Walidator dokumentacji wymusza liczbę znaków Unicode zgodnie z [polityką](../config/documentation-policy.json); przekroczenie limitu, zły format polityki lub brak wymaganej dokumentacji powodują FAIL. Sama długość i obecność dokumentów nie potwierdzają kompletności architektury, weryfikacji zagrożeń ani prawdziwości deklaracji.

Walidator sprawdza JSON Schema Draft 2020-12, format `date-time` przykładowego zdarzenia syntetycznego, zgodność metadanych, autorstwo oraz wybrane sygnatury sekretów i ryzykowne ścieżki. Skaner nie zastępuje audytu prywatności ani badania rzeczywistych danych. Walidacja strukturalna jest niezależna od testów sprzętowych.

**Hierarchy dowodów:** test strukturalny, jednostkowy, kontraktowy, integracyjny, instalacyjny, kompatybilności oraz walidacja fizycznego urządzenia (gdy dotyczy). Test na emulatorze nie jest dowodem walidacji fizycznej. Dla każdego raportu zapisz exact SHA, runtime, środowisko, wersje, parametry, wynik i ograniczenia. `NOT_RUN` nie znaczy `PASS`.

Testy wykonuj w izolowanym środowisku, z minimalnymi uprawnieniami i bez ujawniania sekretów. Wydanie jest odrębną czynnością, patrz [Wydania](releases.md).


## Kontrola publicznej witryny

CI buduje stronę statyczną bez publikacji: `python -m mkdocs build --strict` oraz `python scripts/validate_pages.py --site-dir site`. Sprawdza zgodność kodu z bieżącym SHA `pull_request.head.sha` (lub SHA zdarzenia push); poprawny test PR nie jest testem konfiguracji GitHub Pages ani zgodą na publikację.

## Prototyp Web E2

`node --test tests/web/particles.test.mjs`: deterministyczność, kierunki sił, ograniczenia, resize, wrap i przypadki brzegowe. `python -m unittest discover -s tests -p test_web_prototype.py -v`: wywołanie Node oraz Chromium z syntetycznym scenariuszem na serwerze loopback. Na CI brak wymaganego narzędzia jest błędem; lokalnie kontrola może być SKIPPED z uzasadnieniem. Test przeglądarkowy sprawdza widoczne cząsteczki, cztery efekty, suwaki, pauzę i reset. Nie potwierdza fizycznej kamery, pełnego ekranu, latencji ani braku telemetrii MediaPipe.

## MediaPipe E3/E4

Dowód E3: https://github.com/MatPomGit/app-genvis/actions/runs/48398859870 (HEAD 03f31cbd222e7f2feaebd66068207466cd0ee8ba). CI potwierdził przygotowanie modelu i pakietu oraz inferencję na syntetycznym Canvas. E4 rozszerza testy Node o utratę dłoni, odłączony track, błąd odtwarzania i restart po anulowaniu; testy Pythona o obowiązkowy pin SHA-512. Po `python scripts/prepare_genvis.py` i `python scripts/prepare_genvis_pages.py` polecenie `GENVIS_REAL_ASSETS=1 python -m unittest discover -s tests -p test_web_assets.py -v` sprawdza realny model, trzy puste klatki i zablokowanie zewnętrznego fetch przez rzeczywistą politykę CSP. DNS poza loopback jest dodatkowo blokowany w Chromium. Wynik E4 musi być odczytany dla aktualnego HEAD. Testy nie stanowią dowodu rozpoznania realnej dłoni, fizycznej kamery, wszystkich kanałów egress, wydajności i praw do redystrybucji.

## Kandydat Pages E5

`python scripts/prepare_genvis_pages.py` sprawdza zamknięty zbiór plików i hashe wszystkich zasobów, pomija raport wewnętrzny i tworzy build/genvis-pages. Testy test_genvis_pages.py odrzucają nadmiarowe i zmienione pliki oraz symlinki. CI ładuje gotowy artefakt pod /app-genvis/ na loopback: test_web_prototype.py sprawdza właściwy interfejs, test_web_assets.py sprawdza katalog główny, MIME WASM, secure context, rzeczywisty model i CSP. Loopback jest bezpiecznym kontekstem, nie dowodem działania TLS ani fizycznej kamery. Raport i kandydat pozostają na runnerze; brak uploadu i wdrożenia.

## E6 automatyczna fuzja

Testy Node w tests/web/vision.test.mjs: osobne pozycje obu tęczówek i głowy, filtr widoczności pozy, centroidy maski, wybór wag wg efektu, ograniczenie sumy wag i brak redundantnej głowy, round robin, TTL i awaria modelu. Test realnych zasobów wymaga inicjalizacji wszystkich trzech modeli i wykonania inferencji na pustych klatkach. Brak detekcji na pustej klatce jest kontrolą negatywną, nie dowodem skuteczności detekcji osoby, jakości maski lub dokładności spojrzenia. 

## Domyślny tryb Auto

Test jednostkowy sprawdza granice czasowe, powtarzalność cyklu i ręczne nadpisanie; Chromium sprawdza domyślnie zwinięty panel, ukrycie selektora, dostępność przycisku kamery, rozwinięcie i ponowne zwinięcie. E4.0: CI 48403720676 na adb6ab7 wykazał, że zwinięty details zachowywał prostokąty układu potomków w Chromium. Jawna reguła CSS display:none dla zamkniętego panelu usuwa je z układu. Regresja sprawdza wszystkie siedem kontrolek, brak fokusu zamkniętego selektora, fokus po rozwinięciu i ponowne ukrycie. Test nie jest pomiarem jakości wizualnej przejść.

Stabilizacja E4: testy anulowania i serializacji inicjalizacji, zwalniania częściowego zestawu modeli, aktualizacji wag i TTL między klatkami, regulatora jakości i spójności pinów. Wyniki na nowym SHA wymagają CI. Dodano test rzeczywistego MediaStream z syntetycznym urządzeniem Chromium: aktywacja, inferencja z video, brak audio, stop i ended tracks, symulowana odmowa oraz restart. To nie jest fizyczna kamera ani pełny test UI. Dodatnia detekcja realnym modelem, integracja wszystkich zdarzeń GUI, benchmarki i kamera fizyczna pozostają otwarte.

E6.0 walidacja po scaleniu #3: CI 48409190254 potwierdził HEAD 928b643d2e6bd0501ba7c6e3b185e1b0b358462e, a push CI 48410294003 zakończył się sukcesem na main. Rozszerzony test Chromium uruchamia rzeczywisty DOM, syntetyczny MediaStream, pauzę, syntetyczne zdarzenia visibilitychange/pagehide/ended, odmowę i restart oraz sprawdza zakończone tracks. Raportuje średni i p95 odstęp rAF oraz FPS rAF przy aktywnej kamerze, bez progu wydania. Resource Timing wykrywa zewnętrzne wpisy; nie stanowi kompletnej obserwacji egress. Dodatnie kontrole opcjonalnie: GENVIS_POSITIVE_FIXTURES wskazuje lokalny katalog hand.jpg, face.jpg, pose.jpg z zatwierdzonymi obrazami. Test wymaga odpowiednio 21/478/33 punktów i maski pozy; bez fixture raport NOT_RUN. Obrazy nie trafiają do repozytorium ani do artefaktu publikacji. Wynik wymaga CI nowego HEAD.

E4.0: CI 48413009538 na HEAD ef0b0fd1b247e52695f29d186129b135fd58ba65 zakończył się FAIL: `default-src 'none'` blokował ramkę testową. Wyłącznie tymczasowy smoke.html otrzymuje `frame-src 'self'`; index.html i dyrektywa connect-src pozostają bez zmian. Test sprawdza dostęp do DOM ramki oraz aktywność strumienia podczas pomiaru. Wynik poprawki wymaga CI nowego HEAD.

E4 po scaleniu #4: nowy raport GENVIS_SYNTHETIC_METRICS zawiera csp_details z liczbą, dyrektywą, zredukowanym celem i źródłem. Dodatkowe testy test_genvis_deployment.py sprawdzają negatywne warianty exact SHA, main i dwóch flag dystrybucji oraz podstawowe ograniczenia workflow. To test preflight, nie autoryzacja ani wykonanie deploymentu.

E4 optymalizacja fizyki: test referencyjny porównuje pierwotny wzór Math.hypot dla czterech efektów, 18 źródeł, wag, niepoprawnych źródeł i dużych współrzędnych; test całego kroku porównuje pozycje i prędkości z tolerancją 1e-9. Istniejące testy deterministyczności, zawijania i ograniczenia prędkości pozostają. Korzyść CPU i FPS nie jest deklarowana przed pomiarem. CI rAF nie izoluje kosztu fizyki.

E4 telemetrii: Node sprawdza string, URL, Request, normalizację origin, zachowanie body, same-origin i przekazywanie argumentów. Chromium sprawdza guard w faktycznym UI oraz zerowe naruszenia CSP dla odml.pa.googleapis.com, zachowując istniejący negatywny probe do .invalid. GENVIS_LONG_PRIVACY=1 rozszerza ostatnią sesję syntetyczną do 65 s i raportuje sustained_privacy; bez tej zmiennej NOT_RUN. CI quality i przyszły autoryzowany build Pages ustawiają tę zmienną jawnie; dodatkowy czas około 65 s mieści się w istniejącym limicie 8 minut. Pełny egress i fizyczne urządzenie nie są potwierdzone.

Dowód po stabilizacji: CI 48418719217 na HEAD 79065f3befdccb28b1a484d5cdf8c11d0d1977cf: 104 testy + 1 opt-in osobno PASS, powtórzony smoke 2/2 PASS; 120 próbek, 52.56 FPS, średnio 19.03 ms, p95 33.3 ms, telemetry_fetch_guard PASS, sustained_privacy PASS, 0 naruszeń CSP. Dodatnie kontrole NOT_RUN. Nowy test test_genvis_launcher.py sprawdza rzeczywistą stronę, loopback, MIME i nagłówki; cache i kamera wymagają osobnego sprawdzenia na exact SHA.

Overlay: testy Node geometrii, rzeczywistych markerów siły, TTL, utraty detekcji i wyłączenia; smoke Chromium sprawdza widoczność i pauzę. Syntetyczne fixture nie potwierdzają detekcji fizycznej osoby.

Regresje: cache overlay, kadencja, limit pikseli, jeden bitmap w locie, TTL, zamykanie, GPU/CPU; Chromium wymaga autostartu i inferencji 3 modeli w workerze. Fizyczny GPU i kamera NOT_RUN.
