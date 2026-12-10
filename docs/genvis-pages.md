# GenVis: przygotowanie GitHub Pages

**Stan:** LOCAL_CANDIDATE / NOT_DEPLOYED. Docelowy adres: https://matpomgit.github.io/app-genvis/. To plan hostingu, nie aktywna witryna.

## Budowa lokalna

```bash
python scripts/prepare_genvis.py
python scripts/prepare_genvis_pages.py
python -m http.server 8000 --bind 127.0.0.1 --directory build/genvis-pages
```

Kandydat zawiera wyłącznie jawnie wymienione pliki frontendowe, LICENSE/NOTICE i zasoby vendor przypięte SHA-256. Osobny manifest build/genvis-pages-manifest.json jest poza katalogiem witryny; build/genvis/asset-report.json, docs/, .github/, config/ i testy są wyłączone. Brak uploadu lub deployu. Katalogu kandydata nie zastępuje się automatycznie. Przy kolejnym buildzie przenieś poprzednie katalogi. Istniejący build/site MkDocs pozostaje oddzielny.

## Publikacja jednym uruchomieniem

1. Jednorazowo skonfiguruj Settings > Pages > Source: GitHub Actions oraz chronione środowisko github-pages (main, wymagany niezależny reviewer, bez bypassu). Właściciel udzielił zgody na kanał publikacji 2026-12-10 ([Issue #1](https://github.com/MatPomGit/app-genvis/issues/1#issuecomment-7586158104)). Przed publikacją zakończ audyt licencji, NOTICE, prywatności, aparatury, niezależny review, kontrolę CI i zatwierdzenie wyjątku artefaktu aplikacji.
2. Po spełnieniu bramek i scaleniu zatwierdzonych zmian: Actions > GenVis Pages (authorized manual deployment) > Run workflow > main. Bez ręcznego SHA i dodatkowej zmiennej repozytorium. GitHub automatycznie przypina SHA zdarzenia; preflight sprawdza jego zgodność z checkout i wypisuje wersję z config/component.json. Obie flagi distribution_approved muszą mieć wartość true po udokumentowanym audycie.
3. Workflow buduje i testuje ten sam artefakt, sprawdza allowlistę i hashe, uploaduje wyłącznie build/genvis-pages. Osobny job deploy używa chronionego środowiska github-pages; zatwierdzenie wdrożenia w GitHub odnosi się do konkretnego runu. Build ma contents: read, deploy pages: write i id-token: write. Brak automatycznej publikacji po merge.
4. Po deploy sprawdź HTTPS, MIME modelu/WASM/JS, kamerę za zgodą, cztery efekty i brak transmisji. Zapisz wersję, SHA, run, URL i wyniki. Rollback: przywróć poprzedni zatwierdzony artefakt albo wycofaj Pages, zgodnie z polityką.

**Stan:** distribution_approved pozostaje false. Zgoda właściciela na publikację nie zastępuje potwierdzenia praw redystrybucyjnych, recenzji, fizycznej kamery ani ustawień GitHub. Chronione środowisko i rzeczywisty HTTPS pozostają niezweryfikowane. Wymogi [polityki Pages](pages.md) pozostają w mocy.

Worker jest na ścisłej allowliście. Blob bootstrap wskazuje stały lokalny skrypt i dziedziczy CSP dokumentu; negatywny test same-origin redirect wymaga egzekwowania connect-src i script-src w workerze bez niestandardowego nagłówka hostingu. Pełny audyt egress SDK, kompatybilność i rzeczywisty HTTPS wymagają potwierdzenia. Flagi dystrybucji pozostają false.
