# E1.0: audyt gotowości MVP

Data: 2026-12-09. Base PR HEAD: 12c15a7f3a8c80acee7ab6c9381577a1cc5f9c33. Issue #1, PR #2. Ryzyko R2.

## Ustalenia
- CI https://github.com/MatPomGit/app-genvis/actions/runs/48394128076: FAIL; walidacja struktury, roadmap, Pages i build PASS; testy jednostkowe: 2 FAIL i 5 ERROR. Przyczyna: testy używają placeholderów i inicjalizują kopię już skonfigurowanego repozytorium innym ID. Naprawa: izolowana fixture inicjalizatora, strukturalna modyfikacja YAML dla fixture wydania i negatywnego testu CFF, jawny brak sprzętu w syntetycznym wydaniu. Zachowano wszystkie asercje i produkcyjny walidator.
- API MediaPipe: DESK_REVIEW PASS (dokumentacja); faktyczne npm install, model, WASM, licencje i telemetria NOT_RUN / HOLD przed wydaniem.
- LIB: audyt drzewa PASS; integracja web UNAVAILABLE dla czterech aktualnych drzew. Szczegóły w docs/dependencies.md.
- Kod aplikacji, kamera fizyczna, wydanie i deploy NOT_RUN.

## Kolejność implementacji

1. Czysty frontend w src/web (Vite, TS, lockfile, testy); render Canvas i sterowanie kursorem, efekt Attraction oraz wspólne funkcje sił. Stały seed w testach, dt w sekundach, limit prędkości i NaN.
2. Repulsion, Vortex, Flow; ustawienia i reset. Presety bez zapisu danych z kamery.
3. Adapter kamery i MediaPipe VIDEO: nowa klatka, monotoniczny timestamp, maksymalnie dwie dłonie, CPU jako pierwsza konfiguracja testowa, zamykanie instancji, anulowanie nieaktualnego startu oraz stop wszystkich tracks. Tryb kursora przy odmowie lub błędzie.
4. Punkty dłoni, odległość pinch znormalizowana rozmiarem dłoni, prędkość z dt, filtracja, histereza, jednokrotne odbicie lustrzane i wygaszanie po utracie detekcji.
5. Testy: synthetic fixtures, Playwright bez fizycznej kamery, odrębny test sprzętowy; brak wysyłania danych i telemetrii, audyt CSP i licencji. Profilowanie: rozdzielenie FPS renderu i inferencji, p50/p95 latencji programowej; rzeczywiste motion-to-photon wymaga osobnego pomiaru.
6. Build pod ścieżką projektu i audyt zawartości statycznego artefaktu; dostosować politykę Pages bez osłabienia bramek. Publikacja po osobnej zgodzie.

Nie oznaczać kryteriów M1/M2 jako ukończonych przed potwierdzeniem na exact SHA. Bez nowych bibliotek i GPU do czasu realnej potrzeby.

Kontrola po pierwszej poprawce: https://github.com/MatPomGit/app-genvis/actions/runs/48395025361 — wszystkie wcześniejsze testy kontraktowe PASS; layout FAIL, ponieważ raport utworzył zabroniony katalog reviews/. Raport przeniesiono do docs/; walidator układu pozostaje bez zmian.
