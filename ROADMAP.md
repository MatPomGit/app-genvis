# ROADMAP

**Plan 1.0.0 | 2026-12-09.** Stan: prototyp kursora i kamery z realną inferencją potwierdzoną w E4; E5 przygotował lokalny kandydat Pages (CI 48401235558); E6 rozszerzył automatyczną fuzję kamery (CI 48403093395); domyślny automatyczny cykl efektów, ukryty selektor i syntetyczny MediaStream przechodzą CI 48409190254; #3 scalono, CI main 48410294003 PASS. Rozszerzona walidacja GUI, dodatnia inferencja i pomiary pozostają do potwierdzenia. Kryteria fizycznej kamery, pełnego smoke i wydania pozostają otwarte. Zadania: [Issue #1](https://github.com/MatPomGit/app-genvis/issues/1) i kolejne Issues; wydania: Milestones. SemVer jest niezależny od M0–M7.

Zaznacz `[x]` tylko z dowodem potwierdzającym kryterium: ` | evidence: https://github.com/OWNER/REPO/pull/123`. Raport: `python scripts/roadmap_progress.py`. Statusy sprzętowe i syntetyczne rozdzielamy.

## M0 Koncepcja

- [x] M0.1 Uzgodniono cel, odbiorców i zakres | evidence: https://github.com/MatPomGit/app-genvis/issues/1
- [x] M0.2 Uzgodniono kryteria akceptacji MVP z Issue #1 | evidence: https://github.com/MatPomGit/app-genvis/issues/1

## M1 Architektura

- [x] M1.1 Walidacja struktury przechodzi (E4; aktualny HEAD podlega ponownej kontroli) | evidence: https://github.com/MatPomGit/app-genvis/actions/runs/48400035652
- [x] M1.2 Udokumentowano kontrakty, właścicieli, przypięte zależności MediaPipe i status integracji LIB | evidence: https://github.com/MatPomGit/app-genvis/actions/runs/48400035652

## M2 MVP

- [ ] M2.1 Po otwarciu strony animacja Attraction, Repulsion, Vortex i Flow Field reaguje na kursor; kamera po jawnej zgodzie steruje polem cząsteczek z jednej lub dwóch dłoni
- [ ] M2.2 Smoke test obejmuje odmowę zgody, brak kamery, utratę dłoni, reset, pełny ekran, zatrzymanie i zwolnienie tracks

## M3 Implementacja

- [ ] M3.1 Presety, regulacja siły, smug, liczby i rozmiaru cząsteczek, palety oraz planowane efekty są zaimplementowane zgodnie z zakresem wydania
- [ ] M3.2 Testy jednostkowe i przypadki brzegowe przechodzą

## M4 Walidacja

- [ ] M4.1 Testy integracyjne i regresyjne przeglądarek przechodzą; osobny raport fizycznej kamery, FPS i latencji
- [ ] M4.2 Zweryfikowano prywatność, licencje modelu, WASM, zależności oraz brak transmisji klatek i landmarków

## M5 Użyteczność

- [ ] M5.1 Czyste środowisko buduje aplikację; statyczny artefakt działa pod ścieżką projektu i HTTPS
- [ ] M5.2 Dokumentacja odpowiada rzeczywistym funkcjom, ograniczeniom i obsłudze klawiaturą

## M6 Stabilizacja

- [ ] M6.1 Zweryfikowano kontrakty, SemVer, kompatybilność i ewentualne migracje presetów
- [ ] M6.2 Bramki wydania oraz niezależny review zakończone

## M7 Wydanie stabilne

- [ ] M7.1 Autoryzowane stabilne wydanie z identyfikowalnym artefaktem jest dostępne
- [ ] M7.2 Odbiorca otwiera zatwierdzoną stronę lub przypięty artefakt i odtwarza główny scenariusz bez instalacji

## Plan wersji

| Wersja | Zakres planowany |
| --- | --- |
| 0.1.0 | Kamera, automatyczna fuzja dłoni, pozy, głowy, tęczówek i centroidów sylwetki, automatyczny cykl Attraction/Repulsion/Vortex/Flow; kursor i podstawowe parametry; stabilizacja |
| 0.2.0 | Wygładzanie ruchu, gest pinch i przejścia sił; scalone w 0.3.0, CI main 48592966635 PASS |
| 0.3.0 | Gravity, Light Painting, Particle Hands; PR #10 scalony, CI main 48592966635 PASS |
| 0.4.0 | Particle Network, pięć presetów i sześć palet; implementacja w kandydacie 0.5.0 |
| 0.5.0 | Adaptacja liczby, skali i krawędzi oraz benchmark rdzenia; CI/review do potwierdzenia |
| 0.6.0 | WebGL 2, jeśli Canvas 2D ogranicza wydajność |
| 0.7.0 | Rozbudowane efekty sylwetki, analiza ruchu obrazu, opcjonalne audio po osobnej zgodzie |
| 0.8.0 | Eksport PNG i nagrywanie generowanej animacji za zgodą |
| 0.9.0 | Zatwierdzone integracje lib-*, kompatybilność |
| 1.0.0 | Stabilna aplikacja, test fizycznej kamery i osobno autoryzowana publikacja |

Wersje są propozycją zakresu, nie deklaracją wydanych pakietów. Kolejność po MVP zależy od wyników testów i realnego wykorzystania.

E4 gotowości Pages: diagnostyka zdarzeń CSP i ręczny workflow z bramką exact SHA; wynik wymaga CI. Prawa dystrybucyjne, walidacja fizyczna, niezależny review oraz autoryzacja i runtime HTTPS pozostają otwarte.

CI 48418719217 potwierdził syntetyczny guard telemetrii i sesję 65 s (0 CSP). PR #5 scalono do main 1e0bbfc2a02e36f202a346c3ea60cfe12c9de7bb; dowód main podlega odczytowi. Dodano lokalny launcher realnego frontendu; jego weryfikacja pozostaje otwarta. Brak autoryzowanego Pages i dowodów fizycznej kamery.

PR #7 E5: CI 48423442457 PASS na f36659e76d392471da97a94e11fa9518d415b375, identyczne drzewo main fcd7a01; 60 FPS na syntetycznym strumieniu, autostart i trzy modele w workerze. E7 wykazał luki w granicy CSP workera, recovery, dodatniej detekcji i kopiowaniu buforów. E4 wdraża poprawki, E5 weryfikuje nowy SHA; prawa, fizyczny sprzęt, niezależna recenzja i Pages nadal otwarte.

PR #8: CI 48425043012 na 8cc3350fe7d476fd19100692b7a5e3b7f8c77f32 potwierdza worker CSP i 60,003 FPS (p95 16,8 ms) syntetycznie. Dodatnie fixture i fizyczne urządzenie NOT_RUN. E4 naprawia kontrolę zdrowia workera przy zatrzymanym obrazie; nowy HEAD wymaga CI. Ruleset 29143953 nie wymusza PR, CI ani niezależnego zatwierdzenia (HOLD).

2026-12-10: właściciel autoryzował publikację ([Issue #1](https://github.com/MatPomGit/app-genvis/issues/1#issuecomment-7586158104)); main 23701155b880a4f512779ff49dc35bac8842a1a3 push CI 48426197102 PASS. Uproszczono ręczne wdrożenie: SHA i wersja odczytywane automatycznie, bez parametrów i zmiennej repozytorium. Testy nowego HEAD, review, prawa, środowisko Pages i fizyczne dowody nadal wymagane.

2026-12-10, E4 po E7 PR #9: zakres publicznego prototypu uproszczony na polecenie właściciela. Jedna flaga redystrybucji, CI i techniczny review, rzeczywiste reguły GitHub, izolowany artefakt i smoke. Fizyczna kamera, dodatnie fixture, benchmarki i pełna walidacja pozostają otwartymi zadaniami naukowymi oraz kryteriami stabilnego wydania, a nie bramkami podglądu. Aktualny HEAD wymaga CI; stan praw false, Pages niezweryfikowane.

2026-12-10, E4: wspólny kandydat 0.3.0 obejmuje zakres 0.2.0 i 0.3.0. Brak osobnego wydania 0.2.0. Kryteria roadmapy pozostają otwarte do weryfikacji.

2026-12-10: PR #11 scalony, main fe5c62d, CI 48603297598 PASS. Ponowny audyt licencji dla prototypu: dokładne trzy modele LiteRT Community i deklaracja licencyjna SDK, zachowanie LICENSE/NOTICE; flaga dystrybucji true dla obecnych pinów. Rozszerzony audyt WASM, test CI poprawki i runtime Pages pozostają odrębne.

2026-12-10: publiczna wersja 0.5.0, deployment 48611782023 SUCCESS. Zgłoszenie użytkownika: grafika niezależna od detekcji. Kandydat 0.5.1 zastępuje globalne siły lokalnym sterowaniem położeniem, usuwa celowniki z UI i dodaje testy przestrzennej reakcji. Dowody CI i sprawdzenie fizyczne do potwierdzenia.

0.5.2: ciągła grafika spoczynkowa i optymalizacja rdzenia bez zmiany lokalnej geometrii 0.5.1. Testy porównawcze oraz CI przed publikacją.

0.5.3: CI 48630079979 wykazał regresję 0.5.2 dla 1400 cząsteczek (+85,8% końcowy benchmark) i poprawę dla 5000 (-20,5%). Bezpośrednia integracja pojedynczego efektu oraz sparowany benchmark o dłuższej rozgrzewce i 4 licznościach; nowe wyniki do potwierdzenia.

0.6.0 po audycie nagrania: preferowany worker GPU/CPU, ograniczenie pracy CPU, stabilizacja obserwacji, filtrowanie konturów, profile efektów i prosty interfejs. CI 0.5.3 48651667140 potwierdza przyspieszenie rdzenia dla 850–5000 cząsteczek, nie wydajność fizycznej kamery. WebGL2 po potwierdzeniu kosztu renderera. Cele 60/30 FPS, 1400 cząsteczek i 100 ms wymagają pomiaru sprzętowego.
