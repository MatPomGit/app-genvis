# Komponenty i interfejsy

**Status: PARTIAL_IMPLEMENTATION.** Prototyp bez kamery.

| Moduł | Źródło | Kontrakt | Test |
| --- | --- | --- | --- |
| ParticleEngine | src/web/particles.mjs | [Kontrakty](../contracts.md) | tests/web/particles.test.mjs |
| Interfejs i renderer | src/web/main.mjs | Canvas, pointer events, HTML controls | tests/test_web_prototype.py |
| Kamera i MediaPipe | Planowane | HandSample | NOT_RUN |

Kod przeglądarkowy korzysta z modułów ES. Render i logika DOM są oddzielone od symulacji. Współdzielone biblioteki pozostają poza runtime do audytu integracji.
