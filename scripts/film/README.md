# A visual lexicon

The home page and the 100-second film share the same drawing functions and 28 chapter marks. The web version follows native scroll position. Pause stops the light, the floating archive and the gallery orbit. Scroll, scene buttons and manual controls still work.

Open the archive and drag to rotate the sites. Select a site to use it as the lens subject. Narrow the selection from all 12 featured components to the five optical examples and finally Shader Lens Blur. These counts only describe the selection in the film. Move the pointer across the live image and adjust hoverStrength.

The drawing traces the measured composer surface, text area, command, attachment and send button. Layers and Tilt change the projection of this drawing. Select an input pattern to open its Atlas entry. The editor mounts a real composer. Use the chip to switch commands or type a slash in an empty field. Copy command includes the selected site reference. Submit uses local navigation to search, inspect the drawing or open Atlas. It does not invoke a remote agent.

The eight commands under /taste-mode can be selected on the canvas or from the editor menu. Only hunt and reframe use text queries. Blueprint, hone, upgrade, unslop, rea and check lead to the relevant filmed study. The icon finish cites the separate /impeccable polish command. The collection exercise keeps real site previews in a purpose-built draft and shows the layout changing, with a choice of three background examples and a draggable comparison. It is a design study, not a second production route.

## Rebuild the film

From the frontend root, install the project dependencies, Chrome, FFmpeg with libx264 and AAC, and Python with NumPy and SciPy. Set FILM_BROWSER for a different Playwright browser channel.

```
python scripts/film/score.py
node scripts/film/render.mjs --proof
node scripts/film/render.mjs
```

The master in `.local/film/Taste-Mode.mp4` contains 2,400 frames at 24 fps. The web copy in `src/assets/film/taste-mode.mp4` loads on playback. The original score is synthesized at 48 kHz. No reference video or audio file is required.

With the app running, pass its URL to the browser check.

```
node scripts/film/check.mjs http://127.0.0.1:5173/
```

The manifests in `src/assets/film` identify the 24 site previews and the 12 component previews with their source links. The glass folder was generated for this project. The water is drawn at runtime. The lens and the prompt composer include their original MIT notices in their respective source files.
