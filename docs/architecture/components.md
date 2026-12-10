# Komponenty i interfejsy

**Status: PARTIAL_IMPLEMENTATION.** Prototyp z lokalnym adapterem kamery; inferencja syntetyczna potwierdzona w CI E3.

| Moduł | Źródło | Kontrakt | Test |
| --- | --- | --- | --- |
| ParticleEngine | src/web/particles.mjs | [Kontrakty](../contracts.md) | tests/web/particles.test.mjs |
| Interfejs i renderer | src/web/main.mjs | Canvas, pointer events, presety, adaptacyjna skala i krawędzie sieci | tests/test_web_prototype.py |
| Kamera i MediaPipe | src/web/hands.mjs | CameraController, handSources | tests/web/hands.test.mjs, tests/test_web_assets.py |
| Fuzja multimodalna | src/web/vision.mjs | VisionTracker, faceSources, poseSources, silhouetteSources, fuseSources | tests/web/vision.test.mjs |
| Przygotowanie zasobów | scripts/prepare_genvis.py | config/mediapipe-assets.json | tests/test_prepare_genvis.py |

Kod przeglądarkowy korzysta z modułów ES. Render i logika DOM są oddzielone od symulacji. Współdzielone biblioteki pozostają poza runtime do audytu integracji.
