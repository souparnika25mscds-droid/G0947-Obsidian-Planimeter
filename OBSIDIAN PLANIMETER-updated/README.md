# G0947: OBSIDIAN PLANIMETER

A 2D HTML5 Canvas and JavaScript fantasy puzzle-arcade game set in an ancient volcanic glass quarry. Command vitric-edge planimeter assemblies and boundary wheels to trace closed non-intersecting boundaries around exact grid-cell territories while navigating drifting quarry fog and shattering obsidian cleavage planes.

## Project Structure

- `index.html` — Game shell, HUD, canvas stage, and all 8 UI screens (Main Menu, Level Selection, Instructions, Settings, Gameplay, Pause, Level Complete, Game Over, Final Victory).
- `style.css` — Dark obsidian, volcanic orange, purple/blue fog, and golden UI styling with responsive desktop layout.
- `game.js` — Complete game engine with `SoundEngine`, `ParticleSystem`, `Grid`, `Planimeter`, `BoundaryWheel`, `Territory`, `Fog`, `Obstacle`, `Player`, and `Game` state management.
- `assets/emblem.svg` — Local vector emblem for the Obsidian Planimeter.
- `README.md` — Project documentation, level guide, controls, and running instructions.

## Levels

1. **Level 1 – Obsidian Awakening** (`5×5` grid): Beginner tutorial with 1 target territory (`6` cells), 1 boundary wheel, no fog, and no cleavage-plane hazards.
2. **Level 2 – Split Quarry** (`7×7` grid): Split-lane quarry separated by a volcanic chasm, requiring two independent territory traces (`6` and `8` cells) under light drifting fog.
3. **Level 3 – Shattered Boundaries** (`8×8` grid): Irregular territory shapes (`7` and `9` cells) with blocked crystal formations, 2 boundary wheels, and cycling cleavage-plane fissures.
4. **Level 4 – Fog of Obsidian** (`9×9` grid): Dense drifting fog that obscures distant target indicators while requiring 3 exact territories (`5`, `7`, `10` cells) amidst 3 cleavage-plane hazards.
5. **Level 5 – Volcanic Master Planimeter** (`10×10` grid): Final grand quarry challenge featuring rapid fog, 4 cleavage-plane hazards, 3 boundary wheels, and 3 territories (`8`, `11`, and the Final Exit Territory of `12` cells).

## Controls

- **Arrow Keys / WASD**: Move cursor between grid intersections.
- **Space**: Select / confirm grid intersection to start or extend trace.
- **Mouse Click & Drag**: Trace connected horizontal or vertical boundaries.
- **Enter** (or **Validate Territory** button): Complete and validate a closed territory.
- **Backspace** (or **Undo** button): Undo the previous trace point.
- **R** (or **Reset Trace** button): Reset the current trace attempt.
- **Esc / P** (or **Pause** button): Pause / Resume game.

## Running Instructions

Because browsers restrict certain features on `file://` URLs, serve the folder using any local HTTP server:

```bash
python -m http.server 8080
```

Then open `http://localhost:8080` in a modern desktop browser.
