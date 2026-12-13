# Awakening QA: languages and panoramic scene

The local preview is not the native GBA interpreter. Default panoramic mode uses the full D01P01 image and a shared coordinate transform for actors. Original 3:2 remains selectable; browser fullscreen is still requested with F or the menu.

Butterfree enters after SELECT_LIVES(-1,1), follows the original eight link positions from GS178, and remains present. Movement speed and sprite frame timing are preview approximations. The existing PMDO Idle sheets are used; the native Walk, Sleep, Wakeup, camera/cue timing and exit choreography still require implementation. Optional WAV 10 is the native trouble BGM.

## Languages

The checked reference has only personality_test1_usa.h. The European ROM supports en/de/fr/it/es, not pt-BR. Do not label an English fallback as Spanish. At startup the viewer exports the complete key catalog to tools/mystery-dungeon/local-rom-assets/intro-locales/en.template.json (ignored by Git). Supply complete text-only es.json, pt-BR.json, de.json, fr.json or it.json in that folder or via --locale-dir. Keys and runtime placeholders must be preserved. Incomplete packs stay disabled; changing a language keeps the quiz scores, selected species and scene index, and restarts the current dialogue page. The dialogue catalog includes every question, answer, nature, welcome message, name prompt and awakening message. The UI is partially localized (main navigation/name inputs); remaining settings and QA labels still need localization. Original EU quiz/dialogue extraction into these stable keys is not yet connected; no official translations are shipped.

Run node --test tools/mystery-dungeon/red-intro-preview.test.mjs tools/mystery-dungeon/red-intro-audio.test.mjs. Set PMD_RED_REFERENCE to the existing source checkout to run optional map/script integration tests.

## Optional ROM language discovery

Add --rom "path-to-your-European-B24P01.gba" to the existing preview command. The ROM hash is validated. The scanner searches the verified ground-style pointer/offset shape, compares exact normalized English strings and accepts only unambiguous five-language blocks. It is a discovery pass, not a validated quiz table decoder. It saves coverage and incomplete candidates locally in intro-locales/rom-locale-diagnostic.json and *.rom-candidates.json. Complete verified packs are enabled automatically; partial matches remain disabled. Actual ROM coverage has not been measured yet. Portuguese still needs a separate translation pack.

## GPU preview and local WebM

The preview uses the shared image-quad renderer under client/public/dungeon-runtime. Auto tries PixiJS WebGPU, WebGL2, then real Canvas2D on a new surface. Local PixiJS requires client dependencies installed; the QA server serves only its local distribution file. Browser/device support still needs testing. The tactical expedition is not migrated by this change.

Install ffmpeg and ffprobe locally. Run node tools/mystery-dungeon/convert-red-intro-webm.mjs --audio "path-to-numbered-WAVs". Only the intro and first-rescue IDs are converted; originals are untouched. The output is gitignored at local-rom-assets/intro-audio-webm. The viewer prefers WebM, falling back to WAV when available. Add --audio to the viewer or set MONDRIA_PMD_AUDIO in PowerShell. Opus is perceptually high quality, not lossless; duration/channel checks use a 30ms container tolerance. No soundtrack files are committed.

The existing production Explorers lobby cinematic now consumes the same shared quad renderer, with the existing Canvas2D presentation retained until a native frame is drawn. It does not migrate tactical expedition tiles, ground-town maps, or Chronicles. The native path uses existing scene art/sprite assets; production cinematics are not yet the same script runtime as the QA viewer. The preference key for production is mondria:explorers:renderer (auto by default).

## Diagnóstico CSP y motores

El visor compila PixiJS desde la dependencia local (esbuild de Vite) con `pixi.js/unsafe-eval` en el mismo módulo, sin habilitar unsafe-eval en CSP. Abre `/renderer-check` y pulsa Probar los tres motores. Cada prueba es estricta, muestra el mapa y un sprite local si existe; el contador certifica solamente una llamada de dibujo sin excepción, no lectura de píxeles ni rendimiento. Prueba audio por ID/formato en la misma página; el tiempo de reproducción muestra avance del elemento HTMLAudio, no garantiza salida física de altavoces. El 404 del favicon se elimina y otros 404 se registran con ruta. Pruebas unitarias: `node --test tools/mystery-dungeon/red-renderer-check.test.mjs`. La validación real requiere navegador y archivos locales.

## Tiny Woods QA

After the last awakening dialogue press Enter / Z or the new entry button. The test uses the production solo reducer and projection bundled in a local browser module; the partner is visual only. Shared GPU quad rendering draws disclosed DTEF base tiles; variants, walking animation, partner combat, exact GBA layout generation and reunion are not yet implemented here. No persistent campaign data is modified. Tiny Woods music is original ID 125; the former 115 mapping was Mt. Freeze. Start a fresh intro to retry.

### Walking and exploration QA

Tiny Woods now uses the existing 240ms visual movement helpers and local Walk sheets when available. Hold direction keys; each accepted turn is still discrete, with synchronized visual interpolation and camera. Terrain memory retains only previously disclosed cells within the same run and floor; actors/items are still restricted to the current projection. Minimap is Canvas2D UI, while world quads use selected WebGPU/WebGL2/Canvas2D. The HUD is overlay-based. Tests: `node --test tools/mystery-dungeon/red-tiny-woods-presentation.test.mjs tools/mystery-dungeon/red-tiny-woods.test.mjs`. No production expedition UI or partner combat changes.

### Tiny Woods combat audio

The local QA scene requests music 125 immediately and retries on input if autoplay is blocked. Sound controls preserve intro volume; WebM preferred over WAV. Combat presentation consumes accepted reducer events only. Attack/Hurt/Faint sheets from local PMDO are optional; lunge, blink, impact particles and fade are fallback visual cues. Source IDs come from pret/pmd-red src/sound_names.c; mapping to generic attacks and footsteps is a QA choice, not exact original move/animation mapping. `node --test tools/mystery-dungeon/red-tiny-woods-combat.test.mjs`.

### Portrait and walking polish

Shared pmd-portrait component uses local Normal portraits first, validates square dimensions, retains original pixel colors and uses one idle frame when unavailable. Walking cue 503 is retained in the source catalog but not emitted by ordinary walk turns. No replacement footstep sample selected. Tests: `node --test tools/mystery-dungeon/pmd-portrait.test.mjs tools/mystery-dungeon/red-tiny-woods-combat.test.mjs`.

### Native sprite scale and walking audio

Tiny Woods uses native 1:1 source/world pixels across all motion sheets. Local Shadow.png white center markers align each frame to a shared ground point; sheets without usable markers use a cell-center fallback. Walk ticks run continuously rather than restarting each tile. `pret/pmd-red/src/dungeon_entity_movement.c` DisplayActions_Async and `src/dungeon_action_execution.c` ACTION_WALK do not explicitly emit a footstep. The original `src/sound_names.c` labels 503/505 as EVENT_FOOTSTEP; ground scripts d09p01 and d10p03 call them explicitly. Do not assign either to ordinary dungeon movement without further evidence. No audio files changed. Tests: `node --test tools/mystery-dungeon/red-tiny-woods-presentation.test.mjs tools/mystery-dungeon/red-tiny-woods-combat.test.mjs`.

### Native dungeon world objects

The QA viewer uses the local `Object/Stairs_Down.None.png`, `Item/Apple_Red.None.png`, `Item/Berry_Oran.None.png`, `Item/Bottle_LightBlue.None.png`, and `Particle/Hit_Neutral.None.png` from PMDCollab RawAsset. Verified source dimensions 24x24, 16x16, and 256x64 (four horizontal 64px frames). The blue bottle is a visual mapping for the generic PP tonic, not proof of original item identity. Files stay local; missing or invalid files are reported in the terminal and menu, with fallback art. Staircase activation remains an explicit reducer action. Money is not a current supply type, and hidden traps are not exposed by the client projection; neither is invented or leaked. Tests: `node --test tools/mystery-dungeon/red-tiny-woods-world-art.test.mjs`.

### Retro command HUD

The local QA dungeon uses a compact retro-inspired HUD, not the original ROM UI assets. M/Esc opens/closes commands; arrows select, Z/Enter confirms, X returns; I opens the bag. During play Z attacks, X uses move slot 0, Shift+direction turns in place, Space waits, Enter uses stairs when on the tile. The moves submenu shows all existing slots and PP. Touch direction pad defaults to coarse pointer devices and is configurable in Options. Diagnostics and technical partner limitations are not part of the gameplay HUD. No combat or rendering changes. Tests: `node --test tools/mystery-dungeon/red-tiny-woods-hud.test.mjs tools/mystery-dungeon/red-tiny-woods-presentation.test.mjs`. Browser visual/interaction checks still required.

## Independent campaign Tiny Woods

The account campaign loads the same `red-tiny-woods.html` presentation used by
QA. The offline awakening importer now exports its lossless WebP sprite sheets,
shadow anchors, DTEF atlas, portraits, world-art objects and numbered Opus/WebM
music/effects into `client/public/dungeon/awakening`. The campaign uses song 125;
it never uses the title music or generic stage WAV as a substitute. Missing
atlas or song 125 blocks entry with an explicit import message. Re-run the
existing `import-explorers-awakening.mjs` command with the same local assets and
audio source; `--audio-webm` can use the existing numbered conversion directory.
No protected audio or sprites are added to Git by this change.

The exported browser bundle contains visual helpers only, not the dungeon
reducer. A same-origin frame receives the fog-filtered saved projection and
sends action requests through the authenticated campaign WebSocket. Accepted
turns and combat events are saved server-side. Returning to saves does not
abandon the run. The partner retains the QA visual following behavior only;
partner AI/HP and story progression beyond Tiny Woods are not implemented.

### Configurable dungeon camera

The shared QA/campaign scene defaults to 80% zoom, approximately 96 CSS
pixels per 24px tile at desktop sizes (20 × 11.25 tiles at 1920 × 1080).
Menu → Options → Camera zoom cycles 50%, 65%, 80%, 100%, saved in browser
localStorage under the v2 key. The previous scale preference is reset once
because the scale baseline changed. The viewport fills the screen, while
small floors are padded rather than stretched. Actor source scale, HUD,
fog-of-war projection and turn logic are unchanged. Dark unexplored tiles
remain hidden by the original room/two-tile corridor sight rules.

After a presentation-only change, refresh the existing generated package
without re-encoding images or audio:
```sh
node tools/mystery-dungeon/refresh-tiny-woods-presentation.mjs
```
The full importer remains the canonical installation path.
