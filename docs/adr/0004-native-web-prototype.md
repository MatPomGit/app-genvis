# ADR-0004: prototyp bez bundlera

**Status:** proposed. **Data:** 2026-12-09.

**Kontekst:** pierwszy etap grafiki cząsteczkowej potrzebuje jedynie Canvas i wejścia wskaźnikowego. **Decyzja:** natywne moduły ES, HTML i CSS w src/web; Node do testów. Brak frameworka, npm i bundlera w E2. **Alternatywy:** TypeScript/Vite od początku zwiększają liczbę zależności bez potrzeby w tym module. **Konsekwencje:** aplikacja otwiera się z dowolnego serwera statycznego; MediaPipe może wymagać przypiętego pakietu i bundlera w kolejnym etapie. Nie zmieniamy wymogu kontroli licencji i telemetrii. **Dowody:** testy rdzenia i przeglądarki powiązane z PR #2. **Kontrakty:** [contracts](../contracts.md).
