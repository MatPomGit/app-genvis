# Historia zmian

## [Unreleased]

- 2026-12-13: domyślne Przyciąganie wyłącznie centrami dłoni o wadze kursora; diagnostyka domyślnie ukryta, inne efekty dostępne w ustawieniach.

- 2026-12-12: smoke Chromium rozdziela limit startu (60 s) od limitu wykonania UI (45 s), z osobną diagnostyką i bez ponawiania testu lub zmiany asercji.

- 2026-12-10: 0.6.0: retry CPU worker, skalowanie wejścia CPU, opcjonalna maska CPU, krótka stabilizacja detekcji, filtr konturów, odrębne profile ośmiu efektów, pomiary kosztu i wersja w nagłówku, uproszczone polskie UI.

- 2026-12-10: 0.5.3: pojedynczy efekt w jednym przebiegu bez buforów akumulacji, współczynniki aktualizowane przy zmianie źródła, rozszerzony sparowany benchmark i regresja zgodności położeń. Zachowana grafika spoczynkowa.

- 2026-12-10: 0.5.2: ciągła grafika w spoczynku, prekomputacja geometrii, monotoniczny przydział wag, wielokrotne użycie buforów i sparowany benchmark z 0.5.1.

- 2026-12-10: 0.5.1: wszystkie efekty związane z lokalnymi obserwacjami człowieka, bez autonomicznego tła i zawijania; zanik grafiki przy braku wejścia, prostsza diagnostyka i testy przestrzennej odpowiedzi.

- 2026-12-10: naprawiono blokadę Pages po ponownym audycie licencji przypiętych modeli i SDK; zachowano oryginalne pliki licencyjne, dodano odnośniki w NOTICE. Bez zmian aplikacji, hashy, CSP i workflow.

- 2026-12-10: kandydat 0.5.0 obejmuje Particle Network, pięć presetów, sześć palet, adaptacyjne budżety liczby, rozdzielczości i krawędzi oraz benchmark syntetyczny wszystkich trybów. Bez nowych zależności.

- 2026-12-10: E4 po E7: interpolacja pełnych sił z osobnych aktualnych źródeł, reset pinch po TTL, aktywny smoke trzech nowych efektów.

- 2026-12-10: kandydat 0.3.0 obejmuje zakres 0.2.0: adaptacyjne wygładzanie źródeł, pinch z histerezą i przejścia sił 1,2 s. Gravity, Light Painting, Particle Hands w automatycznym cyklu; smugi światła, opuszki dłoni, zachowany fallback. Bez nowych zależności.

- 2026-12-10: publiczny prototyp badawczy: jedna flaga praw dystrybucyjnych, uproszczony workflow, testy właściwego artefaktu i automatyczny manifest wersji/SHA. Walidacja naukowa oddzielona od publikacji podglądu.

- 2026-12-10: uproszczono ręczne uruchamianie GitHub Pages; automatyczny SHA i wersja, bez wprowadzania identyfikatora przez operatora. Zachowano testy artefaktu, blokadę dystrybucji i chronione środowisko.

- 2026-12-09: kontrola błędu i timeoutu workera również przy zatrzymanym obrazie kamery; awaria zwalnia tracks i przywraca tryb kursora.

- 2026-12-09: E4 po audycie E7: dziedziczone CSP workera i negatywne testy przekierowań, ograniczenie błędów capture, jednorazowe odzyskanie CPU, delta obserwacji, test polityki autostartu i opcjonalne dodatnie kontrole workera.

- 2026-12-09: inferencja MediaPipe w dedykowanym workerze z jedną klatką w locie, automatyczny GPU po próbnej inferencji i fallback CPU. Kamera podejmuje jedną próbę autostartu z natywną zgodą; tryb kursora i reduced motion pomijają autostart.

- 2026-12-09: adaptacyjna kadencja inferencji, cache warstwy śledzenia, jednokrotne grupowanie cząsteczek, ograniczenie liczby pikseli Canvas oraz widoczny FPS i liczba cząsteczek.

- 2026-12-09: opcjonalna, domyślnie aktywna po starcie kamery warstwa diagnostyczna landmarków i rzeczywistych punktów siły, z komunikatem braku detekcji.

- 2026-12-09: domyślny run.sh uruchamia właściwy frontend GenVis zamiast przykładowego CLI. Lokalny cache przypiętych modeli, serwer loopback, automatyczne otwarcie przeglądarki i tryb bez kamery.

- 2026-12-09: E4.0 dodaje wąski guard fetch dla telemetrii MediaPipe, niezależny od CSP, regresję w Node i Chromium oraz opcjonalny test długiej sesji. Zasoby vendor bez zmian.

- 2026-12-09: E4.0 optymalizuje gorącą pętlę fizyki: współczynniki źródeł raz na krok, bufor siły, szybki dystans euklidesowy i kwadratowy limit prędkości. Dodano regresje względem poprzednich wzorów; zachowano funkcje i jakość.

- 2026-12-09: E4.0 dodaje diagnostykę CSP bez zapisu payloadów, negatywne testy bramki publikacji i ręczny workflow Pages z domyślnie zablokowaną dystrybucją.

- 2026-12-09: E6.0 rozszerza testy rzeczywistego GUI, syntetycznej kamery, raport czasu klatki, ograniczoną kontrolę Resource Timing i opcjonalne dodatnie kontrole na lokalnych zatwierdzonych obrazach.

- 2026-12-09: E4.0 serializuje i anuluje ładowanie modeli, odświeża wagi i TTL między inferencjami, sygnalizuje ograniczony tryb oraz dostosowuje liczbę cząsteczek do czasu klatki. Dodano regresje, kontrolę spójności pinów i test MediaStream z syntetycznym urządzeniem Chromium; wymagany nowy CI.

- 2026-12-09: E4.0 poprawia ukrywanie panelu zaawansowanego w Chromium; zamknięte kontrolki są usunięte z układu i nawigacji klawiaturą.

- 2026-12-09: domyślny automatyczny cykl czterech efektów, ręczne ustawienia w zwiniętym panelu zaawansowanym.

- 2026-12-09: E6.0 dodaje automatyczną, zależną od efektu fuzję dłoni, ciała, głowy, dwóch tęczówek i zgrubnej sylwetki z maski pozy. Bez wyboru źródeł w UI; jawna zgoda kamery pozostaje.

- 2026-12-09: E5.0 przygotowuje izolowany kandydat GitHub Pages z dokładną listą plików i hashami zasobów, testami gotowego artefaktu pod ścieżką projektu i zachowaniem blokady publikacji.

- 2026-12-09: E4.0: przypięto hash pakietu MediaPipe do potwierdzonego pobrania E3, zaostrzono kontrolę integralności, obsługę utraty i zatrzymywania kamery oraz testy lokalnej inferencji i CSP. E3.0: dodano Hand Landmarker, dwa źródła siły, pinch i lokalny build zasobów.

- 2026-12-09: dodano pierwszy statyczny prototyp GenVis: cztery efekty cząsteczkowe, sterowanie kursorem/dotykiem/klawiaturą, suwaki, trzy palety, pauza, reset i pełny ekran; testy JS i syntetyczny smoke Chromium. MediaPipe pozostaje planowany.

- 2026-12-09: skonfigurowano projekt Generative Vision Studio; zdefiniowano plan przeglądarkowego MVP, MediaPipe, grafiki cząsteczkowej i prywatności. Kod aplikacji pozostaje planowany.

- 2026-11-29: doprecyzowano ARCHITECTURE.md, polecenia agentów i limity dokumentacji.

- 2026-11-29: ROADMAP M0–M7, obliczanie postępu i walidacja CI.

- 2026-11-20: wydzielono źródła GitHub Pages w `pages/` zamiast `docs/`, wprowadzono allowlistę i wykrywanie instrukcji agentowych oraz notatek redakcyjnych. Usunięto `CONTRIBUTING.md` i powiązane odsyłacze.

- 2026-11-20: dodano strukturę architektury, Code of Conduct, governance i support, model zagrożeń, ADR bezpieczeństwa, runbook oraz politykę limitów znaków. Walidator dokumentacji z testami regresyjnymi jest częścią scaffold CI.

- 2026-11-20: ujednolicono kontrakt agentów APP z zasadami Research Autopilot, HomeServer i PRz: R0-R3, DoR/DoD, exact-SHA, granice uprawnień, bezpieczne merge/release, współpraca agentów i pięć lokalnych profili; dodano testy spójności dokumentacji.

- 2026-11-20 (E4.0 hardening): kontrolowane błędy dla boolowskiego JSON Schema i nieskalarnych SPDX; blokada ponownego inicjalizowania aplikacji wydanej; testy regresyjne oraz `pip check` w CI.

- 2026-11-20 (E4.0): inicjalizator metadanych app, syntetyczny przykład CLI i smoke test, mocniejsze kontrole SemVer, CFF, statusu release, SPDX i integralności raportów testowych. Pozostaje odrębna konfiguracja zasad ochrony gałęzi i rzeczywista atestacja wydania.

- Wersja początkowa szablonu. Nie jest to wydanie oprogramowania.

- 2026-11-19: dodano bezpieczny CI szablonu, walidację JSON Schema / RFC 3339 i YAML, testy negatywne, kontrolę podejrzanych plików oraz wzmocnioną bramkę wydania z SHA i sumami kontrolnymi. Wydanie aplikacji nadal pozostaje zablokowane do czasu rzeczywistych testów i zatwierdzenia.

### E4.0 — utwardzenie walidacji i weryfikacji PR #5

- Testy PR wykonują dokładne SHA gałęzi HEAD, a nie domyślny syntetyczny merge SHA.
- W CI budowana i kontrolowana jest wynikowa witryna MkDocs bez publikacji.
- Rozszerzono filtr poleceń agentowych i aktywnego HTML, walidację tytułu aplikacji oraz regresję negatywną.
- Ustawienia rulesetu `main` wymagają odrębnej administracyjnej zmiany; automatyczny PASS nie oznacza approval ani merge.
