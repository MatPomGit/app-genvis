# Interfejsy i kontrakty (projekt)

**Status: PARTIAL_IMPLEMENTATION.** HandSample i wersjonowane presety pozostają projektowane. Właścicielem kontraktu aplikacji jest app-genvis.

- HandSample: monotoniczny timestampMs (ms), handedness (etykieta modelu), 21 landmarków x/y/z (znormalizowane współrzędne MediaPipe), opcjonalna pewność. Współrzędne ekranowe powstają w osobnej transformacji; z nie jest odległością metryczną.
- InteractionSource: x/y w pikselach CSS, vx/vy w px/s, siła i promień, aktywność. Maksymalnie dwa źródła z kamery w MVP; kursor to osobny tryb.
- ParticleSettings: effectId, liczba cząsteczek (integer), siła, promień, rozmiar, długość smugi, paleta; walidacja skończonych wartości i jawnych zakresów. Presety otrzymają schemaVersion przed zapisem.
- Effect: funkcja pola sił dla pozycji cząsteczki, źródeł interakcji i czasu; bez I/O.
- ParticleEngine: aktualizacja ze skończonym dt, ograniczenie prędkości i kontrolowane odradzanie przy granicach.

Klatki i landmarki są przejściowe, bez zapisu i transmisji. Eksport danych pomiarowych nie należy do MVP. Szablonowy config/events.schema.json pozostaje kontraktem syntetycznego przykładu, nie kontraktem aplikacji. Testy: fixtures landmarków, zgodność mapowania lustrzanego, pinch, brak dłoni, deterministyczny seed, brak NaN/Infinity.

## Kontrakt prototypu E2

`ParticleEngine(width, height, count, seed)`, `step(dt, sources, effect, strength)`, `resize(width,height)`, `setCount(count)`, `reset(count)`. CSS px, px/s i sekundy; dt ograniczone do 0,05 s, prędkość do 420 px/s, liczba cząsteczek do 5000. Źródło: {x,y,active}. Efekty: attraction, repulsion, vortex, flow. Ziarno determinuje inicjalizację. Brak zapisu stanu i eksportu. Testy: tests/web/particles.test.mjs.
