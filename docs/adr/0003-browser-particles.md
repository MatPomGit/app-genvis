# ADR-0003: lokalna grafika cząsteczkowa w przeglądarce

**Status:** proposed. **Data:** 2026-12-09.

**Kontekst:** użytkownik oczekuje natychmiastowego dostępu do interaktywnej grafiki z kamery, bez instalowania aplikacji. Najważniejszy efekt to Particle Field.

**Decyzja:** TypeScript/Vite, MediaPipe Hand Landmarker, Canvas 2D i statyczne zasoby. Tryb kursora jako fallback; jedna wspólna symulacja cząsteczek, wymienne funkcje sił. Pętla inferencji i renderowania mają niezależną kadencję. Planowane moduły LIB tylko przy zgodności kontraktów i rzeczywistym wykorzystaniu.

**Alternatywy:** Python + backend zwiększa wymagania instalacyjne i ryzyko przesyłania obrazu; WebGL od pierwszej wersji zwiększa złożoność bez pomiarów; React i edytor węzłowy są zbędne dla MVP.

**Konsekwencje:** wymagany bezpieczny kontekst i zgoda kamery; kompatybilność modeli/WASM i licencje wymagają audytu. Wydajność musi być zmierzona; Worker i GPU pozostają warunkowymi optymalizacjami.

**Dowody:** koncepcja i kryteria w Issue #1; testy runtime NOT_RUN. **Kontrakty:** [contracts](../contracts.md), [dependencies](../dependencies.md).
