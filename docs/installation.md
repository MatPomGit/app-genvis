# Uruchomienie GenVis Studio

Aplikacja działa w przeglądarce, bez serwera zewnętrznego i bez instalacji frontendowych zależności globalnie. Lokalnie wymagane są Python 3.11+, Node/npm dla pierwszego przygotowania modeli oraz współczesna przeglądarka z obsługą Canvas, ES modules i WASM.

Po pobraniu zatwierdzonego checkoutu:

```bash
./run.sh
```

Alternatywnie: python3 run.py. Launcher przygotowuje izolowane środowisko Python, pobiera przypięte zasoby i sprawdza ich integralność, buduje lokalny kandydat w cache build/local/ zależnym od zawartości i otwiera przeglądarkę. Serwer wiąże tylko 127.0.0.1 z automatycznym portem; Ctrl+C kończy proces. Dodatkowe opcje: --cursor-only (bez modeli), --no-browser, --port. Uszkodzony cache wymaga ręcznego przeniesienia, nie jest automatycznie kasowany. Kamera jest opcjonalna; strona podejmuje jedną próbę automatycznego uruchomienia za zgodą przeglądarki. --cursor-only pomija tę próbę.

Publiczny docelowy adres: https://matpomgit.github.io/app-genvis/. Status publikacji i ograniczenia: [GenVis Pages](genvis-pages.md). Lokalny build nie oznacza zatwierdzenia redystrybucji.
