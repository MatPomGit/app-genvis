# Generative Vision Studio

**app-genvis | 0.1.0 (planowana) | SCAFFOLD / NOT_VERIFIED.** Autor: Mateusz Pomianek.

Interaktywna grafika generatywna sterowana ruchem dłoni przed kamerą internetową. Aplikacja jest przeznaczona do kreatywnych instalacji, demonstracji i zabawy z grafiką cząsteczkową. Docelowo działa bez instalacji w przeglądarce, na statycznej stronie HTTPS.

## Planowane funkcje MVP

- Particle Attraction, Repulsion, Vortex i Flow Field.
- Śledzenie jednej lub dwóch dłoni za pomocą MediaPipe Hand Landmarker; tryb kursora działa także bez kamery.
- Regulacja liczby cząsteczek, siły, smug, rozmiaru i kolorów; pauza, reset, pełny ekran.
- Jawne uruchamianie i zatrzymywanie kamery. Przetwarzanie lokalne, bez przesyłania klatek i landmarków.

## Stan

Na obecnym etapie istnieje szkielet repozytorium i plan produktu, a nie działający frontend. Kod produkcyjny powstanie w `src/web/`. Publikacja GitHub Pages wymaga osobnego zatwierdzenia.

[Roadmapa](ROADMAP.md) · [Architektura](ARCHITECTURE.md) · [Kontrakty](docs/contracts.md) · [Zależności](docs/dependencies.md) · [Runbook](docs/runbook.md) · [Zadanie MVP](https://github.com/MatPomGit/app-genvis/issues/1).

## Walidacja szkieletu

W izolowanym środowisku Python 3.11+:

```bash
python -m pip install -r requirements-ci.txt
python scripts/validate_repository.py --phase scaffold
python scripts/validate_documentation.py
python scripts/validate_pages.py
python -m unittest discover -s tests -v
python scripts/roadmap_progress.py
```

Referencyjne CLI z szablonu służy wyłącznie do testów syntetycznych. Nie jest aplikacją GenVis. Zobacz [testy](docs/testing.md), [prywatność](docs/privacy.md), [wydania](docs/releases.md) i [politykę Pages](docs/pages.md).
