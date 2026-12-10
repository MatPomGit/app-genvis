# GenVis: publikacja prototypu badawczego

**Stan:** 0.5.0 DEPLOYED (run 48611782023). 0.5.2 main CI PASS, optymalizacja częściowa; kandydat 0.5.3 oczekuje na CI. Adres: https://matpomgit.github.io/app-genvis/.

GenVis jest eksperymentalną aplikacją wizualną działającą lokalnie w przeglądarce. Nie zapisuje danych uczestników; publikacja podglądu nie oznacza walidacji aparatury ani formalnego wydania stabilnego. Właściciel autoryzował publikację w [Issue #1](https://github.com/MatPomGit/app-genvis/issues/1#issuecomment-7586158104), a w PR #9 zlecił uproszczenie warunków.

## Budowa lokalna

```bash
python scripts/prepare_genvis.py
python scripts/prepare_genvis_pages.py
python -m http.server 8000 --bind 127.0.0.1 --directory build/genvis-pages
```

Kandydat zawiera wyłącznie frontend, LICENSE/NOTICE i zasoby vendor przypięte SHA-256. Manifest poza witryną zapisuje SHA, wersję i hashe plików. Raporty wewnętrzne, docs/, config/, .github/ i testy są wyłączone. Przed kolejnym lokalnym buildem przenieś poprzedni katalog.

## Publikacja jednym uruchomieniem

1. Jednorazowo ustaw Settings > Pages > Source: GitHub Actions. Środowisko github-pages i istniejące ograniczenia GitHub pozostają w mocy; brak dodatkowej procedury zatwierdzania.
2. Przed scaleniem: zielony CI aktualnego HEAD, techniczny review, udokumentowane prawa dystrybucji zasobów. Jedyna flaga `distribution_approved` znajduje się w config/mediapipe-assets.json; jest true dla obecnych pinów na podstawie audytu z 2026-12-10 (docs/dependencies.md); zmiana zasobów wymaga ponownej oceny. Nie żądaj ponownie już udzielonej zgody właściciela.
3. Actions > GenVis Pages (authorized manual deployment) > Run workflow > main. Bez parametrów. Workflow sprawdza automatyczny SHA i flagę, buduje zamknięty artefakt, uruchamia testy preflight/inventory/pinów i smoke Chromium z realnymi modelami, negatywnym CSP workera i guardem telemetrii. Upload wyłącznie build/genvis-pages; oddzielny job deploy z minimalnymi uprawnieniami. Bez automatycznej publikacji po merge.
4. Po pierwszym deploy otwórz HTTPS, sprawdź zasoby, interfejs i kamerę za zgodą; zanotuj run, SHA, wersję i ograniczenia. Rollback: przywróć poprzedni sprawdzony artefakt lub wycofaj stronę.

## Zakres dowodów

Dodatnie fixture, fizyczna kamera/GPU, pełne pomiary FPS/latencji, rozszerzony egress i kompatybilność pozostają zadaniami walidacji badawczej, nie bramkami samego podglądu. Syntetyczny smoke i CSP nie są dowodem walidacji fizycznej ani pełnego audytu sieci. Wykryty wyciek, naruszenie licencji lub niesprawny artefakt blokuje publikację. Nie obniżaj CSP. Formalne wydanie i badania na uczestnikach wymagają własnej walidacji i odpowiednich zgód.

**Stan:** ocena licencyjna obecnych pinów dla prototypu udokumentowana; flaga true. Pierwszy deployment SUCCESS; CI i runtime poprawki 0.5.3 do potwierdzenia. Rozszerzony audyt pochodzenia WASM pozostaje odrębny.
