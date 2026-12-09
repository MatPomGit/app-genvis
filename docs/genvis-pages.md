# GenVis: przygotowanie GitHub Pages

**Stan:** LOCAL_CANDIDATE / NOT_DEPLOYED. Docelowy adres: https://matpomgit.github.io/app-genvis/. To plan hostingu, nie aktywna witryna.

## Budowa lokalna

```bash
python scripts/prepare_genvis.py
python scripts/prepare_genvis_pages.py
python -m http.server 8000 --bind 127.0.0.1 --directory build/genvis-pages
```

Kandydat zawiera wyłącznie jawnie wymienione pliki frontendowe, LICENSE/NOTICE i zasoby vendor przypięte SHA-256. Osobny manifest build/genvis-pages-manifest.json jest poza katalogiem witryny; build/genvis/asset-report.json, docs/, .github/, config/ i testy są wyłączone. Brak uploadu lub deployu. Katalogu kandydata nie zastępuje się automatycznie. Przy kolejnym buildzie przenieś poprzednie katalogi. Istniejący build/site MkDocs pozostaje oddzielny.

## Projekt procedury publikacji (R3, jeszcze nieautoryzowany)

1. Zakończyć audyt praw redystrybucji pakietu, modelu i WASM; potwierdzić prywatny kanał bezpieczeństwa, pełny zakres egress i wymagane dowody fizycznej kamery. Zweryfikować niezależną recenzję, ruleset main i CI exact SHA. Wymagać akceptacji odrębnej polityki artefaktu aplikacji jako wyjątku od szablonowej ścieżki MkDocs.
2. Po zgodzie na konkretny SHA zintegrować zatwierdzony kod. Właściciel zatwierdza konfigurację Settings > Pages > Source: GitHub Actions i środowisko github-pages. Nie ustawiać root main ani docs jako źródła.
3. Przygotować odrębny ręcznie uruchamiany workflow (workflow_dispatch, wyłącznie zatwierdzony main i exact SHA), ze sprawdzeniem aktualnych bramek. Zbudować i przetestować build/genvis-pages w tym samym przebiegu, zweryfikować manifest. Uprawnienia build: contents: read. Dopiero po zgodzie na dystrybucję użyć oficjalnych actions/upload-pages-artifact i actions/deploy-pages przypiętych do zweryfikowanych SHA, upload tylko build/genvis-pages; job wdrożeniowy z pages: write, id-token: write i środowiskiem github-pages. E4 przygotowuje `.github/workflows/genvis-pages.yml`, tylko workflow_dispatch. Preflight wymaga main, zgodności SHA zdarzenia, checkout, wejścia i zmiennej repozytorium GENVIS_PAGES_APPROVED_SHA oraz obu jawnych flag distribution_approved. Zmienna to decyzja operatora dopiero po przeglądzie praw, bezpieczeństwa, urządzenia, CI i niezależnym review; nie zastępuje dowodów. Przed dispatch wymagane jest skonfigurowanie ochrony środowiska github-pages i Pages Source: GitHub Actions. Aktualne flagi false blokują build/upload; nie uruchamiać workflow przed autoryzacją. Piny upload/deploy v4 zweryfikowano przez action.yml w repozytoriach upstream; nie wykonano deploymentu.
4. Po autoryzowanym deployu otworzyć rzeczywisty adres HTTPS, sprawdzić odpowiedzi i typy MIME modelu/WASM/JS, kamerę za zgodą, cztery efekty i brak transmisji. Zapisać SHA, run, URL i wyniki; fizyczny test urządzenia pozostaje osobną kontrolą.
5. Rollback: wycofać Pages albo przywrócić ostatni zatwierdzony artefakt, po weryfikacji jego sum i odrębnej zgodzie. Nigdy nie publikować katalogu repozytorium.

**Blokery:** distribution_approved pozostaje false. Wersja i hash nie dowodzą licencji. Brak administracyjnej weryfikacji konfiguracji Pages, niezależnej recenzji, rzeczywistego HTTPS i fizycznej kamery. [Polityka szablonu](pages.md) pozostaje w mocy.

Workflow używa wyłącznie GitHub-hosted CI, uploaduje tylko build/genvis-pages (retencja 1 dzień) i ma osobny job wdrożeniowy. Publikacja po merge nie jest automatyczna. Samo przygotowanie workflow nie oznacza zatwierdzenia wyjątku od polityki szablonu. Operator musi zatwierdzić dokładny SHA dopiero po przejściu wszystkich bramek. Status administracyjny i ręczny dispatch pozostają NOT_RUN.

Raporty build odzwierciedlają deklarację flagi w przypiętej konfiguracji; nie nadają autoryzacji. Testy wymuszają typ bool i zgodność obu flag, a preflight odrzuca false, brak zgody i niespójny SHA. Bieżące wartości pozostają false; przyszła zmiana wymaga oddzielnej, udokumentowanej decyzji.

Worker jest na ścisłej allowliście. Blob bootstrap wskazuje stały lokalny skrypt i dziedziczy CSP dokumentu; negatywny test same-origin redirect wymaga egzekwowania connect-src i script-src w workerze bez niestandardowego nagłówka hostingu. Pełny audyt egress SDK, kompatybilność i rzeczywisty HTTPS wymagają potwierdzenia. Flagi dystrybucji pozostają false.
